using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using BusTicketPlatform.Booking.Application;
using BusTicketPlatform.Booking.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using Testcontainers.PostgreSql;
using Xunit.Abstractions;

namespace BusTicketPlatform.Booking.Api.IntegrationTests;

[CollectionDefinition("BookingApi", DisableParallelization = true)]
public sealed class BookingApiCollection : ICollectionFixture<BookingPostgresFixture>;

public sealed class BookingPostgresFixture : IAsyncLifetime
{
    public PostgreSqlContainer Container { get; } = new PostgreSqlBuilder().WithImage("postgres:17-alpine").WithDatabase("booking").WithUsername("platform").WithPassword("postgres").Build();
    public WebApplicationFactory<Program> Factory { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        await Container.StartAsync();
        Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Authentication:SigningKey", TestJwt.SigningKey);
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<BookingDatabaseOptions>();
                services.AddSingleton(new BookingDatabaseOptions { ConnectionString = Container.GetConnectionString() });
            });
        });
    }

    public HttpClient CreateClient() => Factory.CreateClient();
    public async Task DisposeAsync() { await Factory.DisposeAsync(); await Container.DisposeAsync(); }
}

[Collection("BookingApi")]
public sealed class BookingFlowTests
{
    private readonly BookingPostgresFixture _fixture;
    private readonly ITestOutputHelper _output;
    public BookingFlowTests(BookingPostgresFixture fixture, ITestOutputHelper output)
    {
        _fixture = fixture;
        _output = output;
    }

    [Fact]
    public async Task Transactional_mail_uses_issued_tickets_and_suppresses_stale_reminders()
    {
        await using var inbox = new MailpitInbox();
        await inbox.StartAsync();
        var config = inbox.Config;
        var api = inbox.Api;
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 2);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client,trip,trip.SeatIds,token);
        var total = hold.Body.GetProperty("seats").EnumerateArray().Sum(s => s.GetProperty("price").GetProperty("amount").GetInt64());
        var booking = await CreateBooking(client,trip,hold.Body.GetProperty("holdToken").GetString()!,token,total,"PREPAID",
            trip.SeatIds.Select(id => Passenger(trip,id,"Nguyễn An")).ToArray());
        var id = booking.Body.GetProperty("id").GetGuid();
        var services = _fixture.Factory.Services;
        var service = services.GetRequiredService<BookingService>();
        using var worker = new BookingMailWorker(services.GetRequiredService<BookingDatabaseOptions>(),
            services.GetRequiredService<TicketQrOptions>(),config,Microsoft.Extensions.Logging.Abstractions.NullLogger<BookingMailWorker>.Instance);
        await ExecuteSql("UPDATE email_outbox SET due_at=now()+interval '1 day' WHERE source_id<>@id", id);
        var smtpPort = config["Smtp:Port"];
        config["Smtp:Port"] = "-1";
        Assert.True(await worker.ProcessNextAsync(default));
        Assert.False(await worker.ProcessNextAsync(default));
        config["Smtp:Port"] = smtpPort;
        await ExecuteSql("UPDATE email_outbox SET due_at=now() WHERE source_id=@id AND kind='pending'",id);
        Assert.True(await worker.ProcessNextAsync(default));
        var payment = new PaymentSucceededMessage(id,Guid.CreateVersion7(),total,"VND");
        await service.ApplyPaymentSucceededAsync(payment,Guid.NewGuid(),default);
        await service.ApplyPaymentSucceededAsync(payment,Guid.NewGuid(),default);
        Assert.True(await worker.ProcessNextAsync(default));
        Assert.False(await worker.ProcessNextAsync(default));
        var messages = (await api.GetFromJsonAsync<JsonElement>("/api/v1/messages")).GetProperty("messages");
        Assert.Equal(2,messages.GetArrayLength());
        var issued = messages.EnumerateArray().Single(m => m.GetProperty("Attachments").GetInt32()==3);
        Assert.Contains("Đã nhận thanh toán", issued.GetProperty("Subject").GetString());
        await service.ApplyTripStatusAsync(new TripStatusChangedMessage(trip.TripId,"CANCELLED"),default);
        await ExecuteSql("UPDATE email_outbox SET due_at=now() WHERE source_id=@id AND kind='reminder'",id);
        Assert.True(await worker.ProcessNextAsync(default));
        Assert.True(await worker.ProcessNextAsync(default));
        Assert.False(await worker.ProcessNextAsync(default));
        var after = (await api.GetFromJsonAsync<JsonElement>("/api/v1/messages")).GetProperty("messages");
        Assert.Equal(3,after.GetArrayLength());
        Assert.Contains(after.EnumerateArray(),m=>m.GetProperty("Subject").GetString()!.Contains("hủy chuyến"));
    }

    [Fact]
    public async Task Check_in_after_preview_prevents_the_entire_group_cancellation()
    {
        var client = _fixture.CreateClient();
        var driver = Guid.CreateVersion7();
        var org = Guid.CreateVersion7();
        var trip = await ImportTrip(client, seatCount: 2, organizationId: org, driverUserId: driver);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, token);
        var total = hold.Body.GetProperty("seats").EnumerateArray().Sum(s => s.GetProperty("price").GetProperty("amount").GetInt64());
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, token, total, "PAY_LATER",
            trip.SeatIds.Select(id => Passenger(trip, id, "Passenger")).ToArray());
        var id = booking.Body.GetProperty("id").GetGuid();
        var store = _fixture.Factory.Services.GetRequiredService<IBookingRepository>();
        var current = await store.GetBookingAsync(id, default);
        var list = (await Send(client, HttpMethod.Get, "/api/v1/tickets", null, token)).Body.GetProperty("items");
        var ticketIds = list.EnumerateArray().Select(t => t.GetProperty("id").GetGuid()).ToArray();
        var preview = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{id}/cancellation-preview", new { ticketIds }, token);
        var scan = new { tripId = trip.TripId, scannedToken = list[0].GetProperty("qrPayload").GetString(), expectedVersion = 0 };
        var checkIn = await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketIds[0]}/check-in", scan,
            TestJwt.Mint(driver, ["DRIVER"], org), Guid.NewGuid().ToString("N"));
        Assert.True(checkIn.Response.IsSuccessStatusCode);
        var cancel = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{id}/cancel", new
        {
            previewId = preview.Body.GetProperty("previewId").GetGuid(), reason = "Change of plans", expectedVersion = current!.RowVersion
        }, token, Guid.NewGuid().ToString("N"));
        Assert.Equal(HttpStatusCode.Gone, cancel.Response.StatusCode);
        Assert.Equal("PREVIEW_STALE", cancel.Body.GetProperty("error").GetProperty("code").GetString());
        Assert.Equal("CONFIRMED", (await store.GetBookingAsync(id, default))!.Status);
        Assert.Equal("CHECKED_IN", (await store.GetTicketAsync(ticketIds[0], default))!.Status);
        Assert.Equal("ISSUED", (await store.GetTicketAsync(ticketIds[1], default))!.Status);
        Assert.All(await store.ListSeatsAsync(trip.TripId, default), seat => Assert.Equal("BOOKED", seat.Status));
    }

    [Fact]
    public async Task Pay_later_mail_has_no_receipt_and_reminders_only_list_active_seats()
    {
        await using var inbox = new MailpitInbox();
        await inbox.StartAsync();
        var config = inbox.Config;
        var api = inbox.Api;
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client,seatCount:2);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client,trip,trip.SeatIds,token);
        var total = hold.Body.GetProperty("seats").EnumerateArray().Sum(s => s.GetProperty("price").GetProperty("amount").GetInt64());
        var booking = await CreateBooking(client,trip,hold.Body.GetProperty("holdToken").GetString()!,token,total,"PAY_LATER",
            trip.SeatIds.Select(id => Passenger(trip,id,"Nguyễn An")).ToArray());
        var id = booking.Body.GetProperty("id").GetGuid();
        var services = _fixture.Factory.Services;
        using var worker = new BookingMailWorker(services.GetRequiredService<BookingDatabaseOptions>(),
            services.GetRequiredService<TicketQrOptions>(),config,Microsoft.Extensions.Logging.Abstractions.NullLogger<BookingMailWorker>.Instance);
        await ExecuteSql("UPDATE email_outbox SET due_at=now()+interval '1 day' WHERE source_id<>@id", id);
        Assert.True(await worker.ProcessNextAsync(default));
        var store = services.GetRequiredService<IBookingRepository>();
        var tickets = await store.ListTicketsForBookingAsync(id, default);
        var preview = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{id}/cancellation-preview",
            new { ticketIds = new[] { tickets[0].Id } }, token);
        var current = await store.GetBookingAsync(id, default);
        var cancelled = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{id}/cancel", new
        {
            previewId = preview.Body.GetProperty("previewId").GetGuid(), reason = "Change of plans", expectedVersion = current!.RowVersion
        }, token, Guid.NewGuid().ToString("N"));
        Assert.Equal(HttpStatusCode.Accepted, cancelled.Response.StatusCode);
        Assert.Equal("CONFIRMED", (await store.GetBookingAsync(id, default))!.Status);
        var next = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{id}/cancellation-preview",
            new { ticketIds = new[] { tickets[1].Id } }, token);
        Assert.Equal(HttpStatusCode.OK, next.Response.StatusCode);
        Assert.True(await worker.ProcessNextAsync(default));
        await ExecuteSql("UPDATE email_outbox SET due_at=now() WHERE source_id=@id AND kind='reminder'",id);
        Assert.True(await worker.ProcessNextAsync(default));
        var messages = (await api.GetFromJsonAsync<JsonElement>("/api/v1/messages")).GetProperty("messages");
        Assert.Equal(3,messages.GetArrayLength());
        var issued = messages.EnumerateArray().Single(m => m.GetProperty("Attachments").GetInt32()==2);
        Assert.Contains("trả sau",issued.GetProperty("Subject").GetString());
        var reminder = messages.EnumerateArray().Single(m => m.GetProperty("Subject").GetString()!.Contains("sắp khởi hành"));
        var body = (await api.GetFromJsonAsync<JsonElement>("/api/v1/message/"+reminder.GetProperty("ID").GetString())).GetProperty("Text").GetString();
        Assert.Contains("Ghế: 2A",body);
        Assert.DoesNotContain("Ghế: 1A",body);
    }

    [Fact]
    public async Task Customer_can_hold_seat_and_pay_later_book()
    {
        var client = _fixture.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/ready")).StatusCode);

        var tripId = Guid.CreateVersion7();
        var orgId = Guid.CreateVersion7();
        var origin = Guid.CreateVersion7();
        var dest = Guid.CreateVersion7();
        var seatSource = Guid.CreateVersion7();
        var snapshot = JsonSerializer.Serialize(new { seats = new[] { new { id = seatSource, code = "1A", deck = 1, row = 1, column = 1, type = "STANDARD", active = true } } });
        var fare = JsonSerializer.Serialize(new { baseFare = 150000, allowPayLater = true, policyVersion = "cancel-mvp-v1" });
        var imported = await client.PostAsJsonAsync("/api/v1/internal/trips/published", new
        {
            tripId,
            organizationId = orgId,
            routeId = Guid.CreateVersion7(),
            busId = Guid.CreateVersion7(),
            originStopId = origin,
            destinationStopId = dest,
            departureAt = DateTimeOffset.UtcNow.AddDays(2),
            arrivalAt = DateTimeOffset.UtcNow.AddDays(2).AddHours(4),
            currency = "VND",
            status = "SCHEDULED",
            sourceTripVersion = 1L,
            routeSnapshot = JsonSerializer.Serialize(new { name = "Đà Nẵng – Hà Nội" }),
            busSnapshot = snapshot,
            farePolicySnapshot = fare
        });
        Assert.Equal(HttpStatusCode.Accepted, imported.StatusCode);

        var user = Guid.CreateVersion7();
        var token = TestJwt.Mint(user, ["CUSTOMER"]);
        var seats = await Send(client, HttpMethod.Get, $"/api/v1/trips/{tripId}/seats", null, token);
        Assert.Equal(HttpStatusCode.OK, seats.Response.StatusCode);
        var seatId = seats.Body.GetProperty("seats")[0].GetProperty("id").GetGuid();

        var hold = await Send(client, HttpMethod.Post, $"/api/v1/trips/{tripId}/seat-holds", new { seatIds = new[] { seatId }, pickupStopId = origin, dropoffStopId = dest }, token, Guid.CreateVersion7().ToString("N"));
        Assert.Equal(HttpStatusCode.Created, hold.Response.StatusCode);
        var holdToken = hold.Body.GetProperty("holdToken").GetString();
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();

        var booking = await Send(client, HttpMethod.Post, "/api/v1/bookings", new
        {
            holdToken,
            contact = new { fullName = "Nguyen Van A", email = "a@example.test", phone = "+84911111111" },
            passengers = new[] { new { seatId, fullName = "Nguyen Van A", pickupStopId = origin, dropoffStopId = dest } },
            expectedTotal = total,
            currency = "VND",
            paymentChannel = "PAY_LATER"
        }, token, Guid.CreateVersion7().ToString("N"));
        Assert.True(booking.Response.IsSuccessStatusCode, booking.Body.ToString());
        Assert.Equal("CONFIRMED", booking.Body.GetProperty("status").GetString());

        var tickets = await Send(client, HttpMethod.Get, "/api/v1/tickets", null, token);
        Assert.True(tickets.Response.IsSuccessStatusCode, tickets.Body.ToString());
        var ticketId = tickets.Body.GetProperty("items")[0].GetProperty("id").GetGuid();
        var ticket = await Send(client, HttpMethod.Get, $"/api/v1/tickets/{ticketId}", null, token);
        Assert.True(ticket.Response.IsSuccessStatusCode, ticket.Body.ToString());
        var firstPage = await Send(client, HttpMethod.Get, "/api/v1/tickets?scope=upcoming&page=0&size=10", null, token);
        Assert.Equal(10, firstPage.Body.GetProperty("size").GetInt32());
        Assert.Equal(ticketId, firstPage.Body.GetProperty("items")[0].GetProperty("id").GetGuid());
        Assert.Equal(tickets.Body.GetProperty("totalElements").GetInt64(),
            firstPage.Body.GetProperty("upcomingCount").GetInt64() + firstPage.Body.GetProperty("pastCount").GetInt64());
        var pastPage = await Send(client, HttpMethod.Get, "/api/v1/tickets?scope=past&page=0&size=10", null, token);
        Assert.Equal(pastPage.Body.GetProperty("pastCount").GetInt64(), pastPage.Body.GetProperty("totalElements").GetInt64());
        var qrPayload = ticket.Body.GetProperty("qrPayload").GetString();
        Assert.StartsWith("BT1.", qrPayload);
        Assert.True(TicketQr.TryVerify(qrPayload!, TestJwt.SigningKey, out var signedId));
        Assert.Equal(ticketId, signedId);
        var bookingCode = booking.Body.GetProperty("code").GetString();
        await using (var connection = new NpgsqlConnection(_fixture.Container.GetConnectionString()))
        {
            await connection.OpenAsync();
            await using var context = new NpgsqlCommand("""
                SELECT payload -> 'payload' ->> 'routeName' FROM outbox_messages
                WHERE aggregate_id = @id AND message_type = 'BookingRevenueContextRecorded'
                  AND payload -> 'payload' ->> 'bookingCode' = @code
                """, connection);
            context.Parameters.AddWithValue("id", booking.Body.GetProperty("id").GetGuid());
            context.Parameters.AddWithValue("code", bookingCode!);
            Assert.Equal("Đà Nẵng – Hà Nội", await context.ExecuteScalarAsync());
        }
        var ticketCode = ticket.Body.GetProperty("publicCode").GetString();
        var deniedLookup = await client.PostAsJsonAsync("/api/v1/tickets/lookup", new
        {
            bookingCode, verificationValue = "wrong@example.test"
        });
        Assert.Equal(HttpStatusCode.NotFound, deniedLookup.StatusCode);
        var qrDenied = await client.PostAsJsonAsync("/api/v1/tickets/lookup", new
        {
            bookingCode = qrPayload, verificationValue = "wrong@example.test"
        });
        Assert.Equal(HttpStatusCode.NotFound, qrDenied.StatusCode);
        var qrAccess = await client.PostAsJsonAsync("/api/v1/tickets/lookup", new
        {
            bookingCode = qrPayload, verificationValue = "0911111111"
        });
        Assert.Equal(HttpStatusCode.OK, qrAccess.StatusCode);
        var qrResult = await qrAccess.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(ticketCode, qrResult.GetProperty("ticketCodes")[0].GetString());
        var lookup = await client.PostAsJsonAsync("/api/v1/tickets/lookup", new
        {
            bookingCode, verificationValue = "0911111111"
        });
        Assert.Equal(HttpStatusCode.OK, lookup.StatusCode);
        var access = await lookup.Content.ReadFromJsonAsync<JsonElement>();
        var lookupToken = access.GetProperty("token").GetString()!;
        Assert.Equal(ticketCode, access.GetProperty("ticketCodes")[0].GetString());
        using var detailRequest = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/tickets/lookup/{ticketCode}");
        detailRequest.Headers.Add("X-Ticket-Lookup-Token", lookupToken);
        var detail = await client.SendAsync(detailRequest);
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
        var detailJson = await detail.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(seatId, detailJson.GetProperty("seatId").GetGuid());
        Assert.False(detailJson.TryGetProperty("contact", out _));
        using var forgedRequest = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/tickets/lookup/{ticketCode}");
        forgedRequest.Headers.Add("X-Ticket-Lookup-Token", (lookupToken[0] == 'A' ? "B" : "A") + lookupToken[1..]);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.SendAsync(forgedRequest)).StatusCode);
        var current = await Send(client, HttpMethod.Get, $"/api/v1/bookings/{booking.Body.GetProperty("id").GetGuid()}", null, token);
        var version = current.Body.GetProperty("rowVersion").GetInt64();
        var preview = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{booking.Body.GetProperty("id").GetGuid()}/cancellation-preview", new { ticketIds = new[] { ticketId } }, token);
        Assert.True(preview.Response.IsSuccessStatusCode, preview.Body.ToString());
        var cancel = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{booking.Body.GetProperty("id").GetGuid()}/cancel", new
        {
            previewId = preview.Body.GetProperty("previewId").GetGuid(),
            reason = "Change of plans",
            expectedVersion = version
        }, token, Guid.CreateVersion7().ToString("N"));
        Assert.True(cancel.Response.IsSuccessStatusCode, cancel.Body.ToString());
    }

    [Theory]
    [InlineData(1, "CUTOFF_PASSED")]
    [InlineData(-1, "TRIP_DEPARTED")]
    public async Task Cancellation_explains_closed_window_at_preview_and_confirmation(int departureInHours, string expectedReason)
    {
        using var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 1);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, token);
        var price = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, token,
            price, "PAY_LATER", [Passenger(trip, trip.SeatIds[0], "Test Passenger")]);
        Assert.Equal(HttpStatusCode.Created, booking.Response.StatusCode);
        var id = booking.Body.GetProperty("id").GetGuid();
        var current = await Send(client, HttpMethod.Get, $"/api/v1/bookings/{id}", null, token);
        var ticketsPath = $"/api/v1/bookings/{id}/tickets";
        var ticket = (await Send(client, HttpMethod.Get, ticketsPath, null, token)).Body[0];
        var ticketIds = new[] { ticket.GetProperty("id").GetGuid() };
        var previewPath = $"/api/v1/bookings/{id}/cancellation-preview";
        var validPreview = await Send(client, HttpMethod.Post, previewPath, new { ticketIds }, token);
        Assert.Equal(HttpStatusCode.OK, validPreview.Response.StatusCode);

        await using var connection = new NpgsqlConnection(_fixture.Container.GetConnectionString());
        await connection.OpenAsync();
        await using var update = new NpgsqlCommand("""
            UPDATE trip_snapshots SET departure_at = @departure, arrival_at = @arrival WHERE trip_id = @trip;
            """, connection);
        var departure = DateTimeOffset.UtcNow.AddHours(departureInHours);
        update.Parameters.AddWithValue("departure", departure);
        update.Parameters.AddWithValue("arrival", departure.AddHours(4));
        update.Parameters.AddWithValue("trip", trip.TripId);
        await update.ExecuteNonQueryAsync();

        var deniedPreview = await Send(client, HttpMethod.Post, previewPath, new { ticketIds }, token);
        var deniedConfirmation = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{id}/cancel", new
        {
            previewId = validPreview.Body.GetProperty("previewId").GetGuid(),
            reason = "Changed plans",
            expectedVersion = current.Body.GetProperty("rowVersion").GetInt64()
        }, token, Guid.NewGuid().ToString());
        foreach (var denied in new[] { deniedPreview, deniedConfirmation })
        {
            Assert.Equal(HttpStatusCode.Conflict, denied.Response.StatusCode);
            var error = denied.Body.GetProperty("error");
            Assert.Equal("CANCELLATION_NOT_ALLOWED", error.GetProperty("code").GetString());
            var details = error.GetProperty("details");
            Assert.Equal(expectedReason, details.GetProperty("reason").GetString());
            Assert.Equal(details.GetProperty("departureAt").GetDateTimeOffset().AddHours(-2),
                details.GetProperty("cutoffAt").GetDateTimeOffset());
        }
        Assert.Equal("ISSUED", (await Send(client, HttpMethod.Get, ticketsPath, null, token)).Body[0].GetProperty("status").GetString());
    }

    [Fact]
    public async Task Holds_are_atomic_and_concurrent()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 2);
        var customerB = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);

        var contenders = await Task.WhenAll(Enumerable.Range(0, 32).Select(async _ =>
        {
            var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
            var started = Stopwatch.GetTimestamp();
            var response = await Send(client, HttpMethod.Post, $"/api/v1/trips/{trip.TripId}/seat-holds",
                HoldBody(trip, [trip.SeatIds[0]]), customer, Guid.CreateVersion7().ToString("N"));
            return (response.Response.StatusCode, Elapsed: Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        }));

        Assert.Single(contenders, result => result.StatusCode == HttpStatusCode.Created);
        Assert.Equal(31, contenders.Count(result => result.StatusCode == HttpStatusCode.Conflict));
        _output.WriteLine($"Seat hold p95 ({contenders.Length} competing requests): {contenders.Select(result => result.Elapsed).Order().ElementAt(30):F0} ms");

        var atomicFailure = await Send(
            client,
            HttpMethod.Post,
            $"/api/v1/trips/{trip.TripId}/seat-holds",
            HoldBody(trip, trip.SeatIds),
            customerB,
            Guid.CreateVersion7().ToString("N"));
        Assert.Equal(HttpStatusCode.Conflict, atomicFailure.Response.StatusCode);

        var seats = await Send(client, HttpMethod.Get, $"/api/v1/trips/{trip.TripId}/seats", null, customerB);
        var unclaimed = seats.Body.GetProperty("seats").EnumerateArray().Single(item => item.GetProperty("id").GetGuid() == trip.SeatIds[1]);
        Assert.Equal("AVAILABLE", unclaimed.GetProperty("status").GetString());
    }

    [Theory]
    [InlineData(4)]
    [InlineData(5)]
    [InlineData(6)]
    public async Task Group_booking_requires_one_passenger_per_held_seat(int count)
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: count);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, customer);
        Assert.Equal(HttpStatusCode.Created, hold.Response.StatusCode);
        var token = hold.Body.GetProperty("holdToken").GetString()!;
        var total = hold.Body.GetProperty("seats").EnumerateArray().Sum(s => s.GetProperty("price").GetProperty("amount").GetInt64());
        var passengers = trip.SeatIds.Select((id, i) => Passenger(trip, id, $"Passenger {i}")).ToArray();
        var missing = await CreateBooking(client, trip, token, customer, total, "PREPAID", passengers[..^1]);
        Assert.Equal(HttpStatusCode.BadRequest, missing.Response.StatusCode);
        var booking = await CreateBooking(client, trip, token, customer, total, "PREPAID", passengers);
        Assert.True(booking.Response.StatusCode == HttpStatusCode.Created, booking.Body.ToString());
    }

    [Fact]
    public async Task Pay_later_for_six_issues_six_tickets_and_consumes_the_trip_quota()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 7, allowPayLater: true);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var seats = trip.SeatIds.Take(6).ToArray();
        var hold = await CreateHold(client, trip, seats, customer);
        var total = hold.Body.GetProperty("seats").EnumerateArray().Sum(s => s.GetProperty("price").GetProperty("amount").GetInt64());
        var passengers = seats.Select((id, i) => Passenger(trip, id, $"Passenger {i}")).ToArray();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, customer, total, "PAY_LATER", passengers);
        Assert.True(booking.Response.StatusCode == HttpStatusCode.Created, booking.Body.ToString());
        var tickets = await Send(client, HttpMethod.Get, "/api/v1/tickets", null, customer);
        Assert.Equal(6, tickets.Body.GetProperty("items").GetArrayLength());
        var extra = await CreateHold(client, trip, trip.SeatIds.Skip(6).ToArray(), customer);
        Assert.Equal("SEAT_HOLD_LIMIT", extra.Body.GetProperty("error").GetProperty("code").GetString());
    }

    [Fact]
    public async Task Hold_can_grow_to_six_but_not_seven_and_releases_removed_seats()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 7);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var invalid = await CreateHold(client, trip, trip.SeatIds, customer);
        Assert.Equal(HttpStatusCode.BadRequest, invalid.Response.StatusCode);
        var hold = await CreateHold(client, trip, trip.SeatIds.Take(4).ToArray(), customer);
        var path = "/api/v1/seat-holds/" + hold.Body.GetProperty("holdToken").GetString();
        async Task<HttpStatusCode> Replace(int count) =>
            (await Send(client, HttpMethod.Put, path, new { seatIds = trip.SeatIds.Take(count).ToArray() },
                customer, Guid.CreateVersion7().ToString("N"))).Response.StatusCode;
        Assert.Equal(HttpStatusCode.OK, await Replace(6));
        Assert.Equal(HttpStatusCode.BadRequest, await Replace(7));
        Assert.Equal(HttpStatusCode.OK, await Replace(3));
        var other = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var released = await CreateHold(client, trip, trip.SeatIds.Skip(3).ToArray(), other);
        Assert.Equal(HttpStatusCode.Created, released.Response.StatusCode);
    }

    [Fact]
    public async Task One_account_cannot_hold_separate_groups_and_pending_payment_consumes_its_quota()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 8, allowPayLater: true);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"], createdAt: DateTimeOffset.UtcNow);
        var responses = await Task.WhenAll(
            CreateHold(client, trip, trip.SeatIds.Take(4).ToArray(), customer),
            CreateHold(client, trip, trip.SeatIds.Skip(4).ToArray(), customer));
        var accepted = Assert.Single(responses, response => response.Response.StatusCode == HttpStatusCode.Created).Body;
        var rejected = Assert.Single(responses, response => response.Response.StatusCode == HttpStatusCode.Conflict).Body;
        Assert.Equal("ACTIVE_SEAT_HOLD", rejected.GetProperty("error").GetProperty("code").GetString());
        var heldSeats = accepted.GetProperty("seats").EnumerateArray().ToArray();
        var token = accepted.GetProperty("holdToken").GetString()!;
        var total = heldSeats.Sum(seat => seat.GetProperty("price").GetProperty("amount").GetInt64());
        var selectedIds = heldSeats.Select(seat => seat.GetProperty("id").GetGuid()).ToArray();
        var passengers = selectedIds.Select(id => Passenger(trip, id, "Passenger A")).ToArray();
        var payLater = await CreateBooking(client, trip, token, customer, total, "PAY_LATER", passengers);
        Assert.Equal(HttpStatusCode.Conflict, payLater.Response.StatusCode);
        Assert.Equal("PREPAID_REQUIRED", payLater.Body.GetProperty("error").GetProperty("code").GetString());
        var prepaid = await CreateBooking(client, trip, token, customer, total, "PREPAID", passengers);
        Assert.Equal(HttpStatusCode.Created, prepaid.Response.StatusCode);
        var remaining = trip.SeatIds.Except(selectedIds).ToArray();
        var overQuota = await CreateHold(client, trip, remaining.Take(3).ToArray(), customer);
        Assert.Equal(HttpStatusCode.Conflict, overQuota.Response.StatusCode);
        Assert.Equal("SEAT_HOLD_LIMIT", overQuota.Body.GetProperty("error").GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Created, (await CreateHold(client, trip, remaining.Skip(2).ToArray(), customer)).Response.StatusCode);
        var otherCustomer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        Assert.Equal(HttpStatusCode.Created, (await CreateHold(client, trip, remaining.Take(2).ToArray(), otherCustomer)).Response.StatusCode);
    }

    [Fact]
    public async Task Booking_validates_passenger_cardinality_channel_and_price_without_consuming_hold()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, seatCount: 2, allowPayLater: false);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, token);
        var holdToken = hold.Body.GetProperty("holdToken").GetString()!;
        var total = hold.Body.GetProperty("seats").EnumerateArray().Sum(item => item.GetProperty("price").GetProperty("amount").GetInt64());

        var missingPassenger = await CreateBooking(client, trip, holdToken, token, total, "PREPAID", [Passenger(trip, trip.SeatIds[0], "Passenger A")]);
        Assert.Equal(HttpStatusCode.BadRequest, missingPassenger.Response.StatusCode);

        var blankName = await CreateBooking(client, trip, holdToken, token, total, "PREPAID",
        [
            Passenger(trip, trip.SeatIds[0], " "),
            Passenger(trip, trip.SeatIds[1], "Passenger B")
        ]);
        Assert.Equal(HttpStatusCode.BadRequest, blankName.Response.StatusCode);

        var unsupported = await CreateBooking(client, trip, holdToken, token, total, "CASH",
        [
            Passenger(trip, trip.SeatIds[0], "Passenger A"),
            Passenger(trip, trip.SeatIds[1], "Passenger B")
        ]);
        Assert.Equal(HttpStatusCode.BadRequest, unsupported.Response.StatusCode);

        var wrongTotal = await CreateBooking(client, trip, holdToken, token, total - 1, "PREPAID",
        [
            Passenger(trip, trip.SeatIds[0], "Passenger A"),
            Passenger(trip, trip.SeatIds[1], "Passenger B")
        ]);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, wrongTotal.Response.StatusCode);

        var created = await CreateBooking(client, trip, holdToken, token, total, "PREPAID",
        [
            Passenger(trip, trip.SeatIds[0], "Passenger A"),
            Passenger(trip, trip.SeatIds[1], "Passenger B")
        ]);
        Assert.Equal(HttpStatusCode.Created, created.Response.StatusCode);
        Assert.Equal(total, created.Body.GetProperty("total").GetInt64());
        Assert.Equal("PENDING_PAYMENT", created.Body.GetProperty("status").GetString());
    }

    [Fact]
    public async Task Expired_prepaid_booking_is_terminal_and_releases_inventory()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, token);
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, token, total, "PREPAID", [Passenger(trip, trip.SeatIds[0], "Passenger A")]);
        Assert.Equal(HttpStatusCode.Created, booking.Response.StatusCode);
        var bookingId = booking.Body.GetProperty("id").GetGuid();

        await ExecuteSql("UPDATE bookings SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = @id", bookingId);
        var seats = await Send(client, HttpMethod.Get, $"/api/v1/trips/{trip.TripId}/seats", null, token);
        Assert.Equal("AVAILABLE", seats.Body.GetProperty("seats")[0].GetProperty("status").GetString());

        var current = await Send(client, HttpMethod.Get, $"/api/v1/bookings/{bookingId}", null, token);
        Assert.Equal("EXPIRED", current.Body.GetProperty("status").GetString());
    }

    [Fact]
    public async Task Booking_and_ticket_are_concealed_and_qr_contains_no_passenger_pii()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client);
        var owner = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var stranger = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, owner);
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, owner, total, "PAY_LATER", [Passenger(trip, trip.SeatIds[0], "Sensitive Passenger")]);
        var bookingId = booking.Body.GetProperty("id").GetGuid();
        var tickets = await Send(client, HttpMethod.Get, "/api/v1/tickets", null, owner);
        var ticketId = tickets.Body.GetProperty("items")[0].GetProperty("id").GetGuid();
        var ticket = await Send(client, HttpMethod.Get, $"/api/v1/tickets/{ticketId}", null, owner);
        var qr = ticket.Body.GetProperty("qrPayload").GetString()!;

        Assert.Equal(HttpStatusCode.NotFound, (await Send(client, HttpMethod.Get, $"/api/v1/bookings/{bookingId}", null, stranger)).Response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Send(client, HttpMethod.Get, $"/api/v1/tickets/{ticketId}", null, stranger)).Response.StatusCode);
        Assert.DoesNotContain("Sensitive", qr, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("example.test", qr, StringComparison.OrdinalIgnoreCase);
        Assert.True(TicketQr.TryVerify(qr, TestJwt.SigningKey, out var signedId));
        Assert.Equal(ticketId, signedId);
    }

    [Fact]
    public async Task Check_in_requires_authorized_assigned_actor_and_is_idempotent()
    {
        var client = _fixture.CreateClient();
        var organizationId = Guid.CreateVersion7();
        var assignedDriver = Guid.CreateVersion7();
        var trip = await ImportTrip(client, organizationId: organizationId, driverUserId: assignedDriver);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, customer);
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, customer, total, "PAY_LATER", [Passenger(trip, trip.SeatIds[0], "Passenger A")]);
        var bookingId = booking.Body.GetProperty("id").GetGuid();
        var ticket = (await Send(client, HttpMethod.Get, "/api/v1/tickets", null, customer)).Body.GetProperty("items")[0];
        var ticketId = ticket.GetProperty("id").GetGuid();
        var qr = ticket.GetProperty("qrPayload").GetString()!;
        var scan = new { tripId = trip.TripId, scannedToken = qr, expectedVersion = 0 };

        Assert.Equal(HttpStatusCode.Forbidden, (await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketId}/check-in", scan, customer, Guid.CreateVersion7().ToString("N"))).Response.StatusCode);
        var unassigned = TestJwt.Mint(Guid.CreateVersion7(), ["DRIVER"], organizationId);
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketId}/check-in", scan, unassigned, Guid.CreateVersion7().ToString("N"))).Response.StatusCode);

        var driver = TestJwt.Mint(assignedDriver, ["DRIVER"], organizationId);
        var unknown = await Send(client, HttpMethod.Post, "/api/v1/tickets/validate", new { tripId = trip.TripId, scannedToken = "UNKNOWN-TICKET", expectedVersion = 0 }, driver);
        Assert.Equal(HttpStatusCode.NotFound, unknown.Response.StatusCode);
        var wrongTrip = new { tripId = Guid.CreateVersion7(), scannedToken = qr, expectedVersion = 0 };
        Assert.Equal(HttpStatusCode.NotFound, (await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketId}/check-in", wrongTrip, driver, Guid.CreateVersion7().ToString("N"))).Response.StatusCode);

        var idem = Guid.CreateVersion7().ToString("N");
        var first = await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketId}/check-in", scan, driver, idem);
        var replay = await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketId}/check-in", scan, driver, idem);
        Assert.Equal(HttpStatusCode.OK, first.Response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, replay.Response.StatusCode);
        Assert.Equal("CHECKED_IN", first.Body.GetProperty("status").GetString());
        Assert.Equal(HttpStatusCode.Conflict, (await Send(client, HttpMethod.Post, $"/api/v1/tickets/{ticketId}/check-in", scan with { expectedVersion = 1 }, driver, Guid.CreateVersion7().ToString("N"))).Response.StatusCode);

        var checkedInPreview = await Send(client, HttpMethod.Post, $"/api/v1/bookings/{bookingId}/cancellation-preview", new { ticketIds = new[] { ticketId } }, customer);
        Assert.Equal(HttpStatusCode.Conflict, checkedInPreview.Response.StatusCode);
    }

    [Fact]
    public async Task Cancelled_trip_snapshot_is_not_sellable()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client, status: "CANCELLED");
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await Send(client, HttpMethod.Post, $"/api/v1/trips/{trip.TripId}/seat-holds", HoldBody(trip, trip.SeatIds), customer, Guid.CreateVersion7().ToString("N"));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, hold.Response.StatusCode);
    }

    [Fact]
    public async Task Trip_cancellation_invalidates_pay_later_ticket_and_releases_seat()
    {
        var client = _fixture.CreateClient();
        var organizationId = Guid.CreateVersion7();
        var driverId = Guid.CreateVersion7();
        var trip = await ImportTrip(client, organizationId: organizationId, driverUserId: driverId);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, customer);
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, customer, total, "PAY_LATER", [Passenger(trip, trip.SeatIds[0], "Passenger A")]);
        var bookingId = booking.Body.GetProperty("id").GetGuid();
        var ticket = (await Send(client, HttpMethod.Get, "/api/v1/tickets", null, customer)).Body.GetProperty("items")[0];
        var ticketId = ticket.GetProperty("id").GetGuid();
        var qr = ticket.GetProperty("qrPayload").GetString()!;

        var service = _fixture.Factory.Services.GetRequiredService<BookingService>();
        var result = await service.ApplyTripStatusAsync(new TripStatusChangedMessage(trip.TripId, "CANCELLED"), CancellationToken.None);
        Assert.True(result.IsSuccess);

        var currentBooking = await Send(client, HttpMethod.Get, $"/api/v1/bookings/{bookingId}", null, customer);
        var currentTicket = await Send(client, HttpMethod.Get, $"/api/v1/tickets/{ticketId}", null, customer);
        var seats = await Send(client, HttpMethod.Get, $"/api/v1/trips/{trip.TripId}/seats", null, customer);
        Assert.Equal("CANCELLED", currentBooking.Body.GetProperty("status").GetString());
        Assert.Equal("CANCELLED", currentTicket.Body.GetProperty("status").GetString());
        Assert.True(!currentTicket.Body.TryGetProperty("qrPayload", out var cancelledQr) || cancelledQr.ValueKind == JsonValueKind.Null);
        Assert.Equal("AVAILABLE", seats.Body.GetProperty("seats")[0].GetProperty("status").GetString());

        var driver = TestJwt.Mint(driverId, ["DRIVER"], organizationId);
        var validation = await Send(client, HttpMethod.Post, "/api/v1/tickets/validate", new { tripId = trip.TripId, scannedToken = qr, expectedVersion = 0 }, driver);
        Assert.Equal(HttpStatusCode.OK, validation.Response.StatusCode);
        Assert.False(validation.Body.GetProperty("valid").GetBoolean());
    }

    // Security audit: these assert the required boundary, rather than accepting the vulnerable result.
    [Fact]
    [Trait("Category", "SecurityAudit")]
    public async Task Security_anonymous_payment_event_cannot_issue_tickets()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, token);
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, token,
            total, "PREPAID", [Passenger(trip, trip.SeatIds[0], "Audit Passenger")]);
        Assert.Equal(HttpStatusCode.Created, booking.Response.StatusCode);
        var id = booking.Body.GetProperty("id").GetGuid();
        var forged = await client.PostAsJsonAsync("/api/v1/internal/payments/succeeded",
            new { bookingId = id, paymentId = Guid.CreateVersion7(), amount = total, currency = "VND" });
        var current = await Send(client, HttpMethod.Get, $"/api/v1/bookings/{id}", null, token);
        var tickets = await Send(client, HttpMethod.Get, "/api/v1/tickets", null, token);
        Assert.True(forged.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden,
            $"Anonymous payment event returned {(int)forged.StatusCode}; booking={current.Body.GetProperty("status")}; tickets={tickets.Body.GetProperty("items").GetArrayLength()}");
        Assert.Equal("PENDING_PAYMENT", current.Body.GetProperty("status").GetString());
        Assert.Empty(tickets.Body.GetProperty("items").EnumerateArray());
    }

    [Fact]
    [Trait("Category", "SecurityAudit")]
    public async Task Security_operator_without_organization_cannot_list_all_bookings()
    {
        var client = _fixture.CreateClient();
        var trip = await ImportTrip(client);
        var customer = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var hold = await CreateHold(client, trip, trip.SeatIds, customer);
        var total = hold.Body.GetProperty("seats")[0].GetProperty("price").GetProperty("amount").GetInt64();
        var booking = await CreateBooking(client, trip, hold.Body.GetProperty("holdToken").GetString()!, customer,
            total, "PREPAID", [Passenger(trip, trip.SeatIds[0], "Audit Passenger")]);
        Assert.Equal(HttpStatusCode.Created, booking.Response.StatusCode);
        var operatorToken = TestJwt.Mint(Guid.CreateVersion7(), ["OPERATOR_ADMIN"]);
        var response = await Send(client, HttpMethod.Get, "/api/v1/operator/bookings", null, operatorToken);
        Assert.True(response.Response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden,
            $"Operator with no organization returned {(int)response.Response.StatusCode}: {response.Body}");
    }

    private async Task ExecuteSql(string sql, Guid id)
    {
        await using var connection = new NpgsqlConnection(_fixture.Container.GetConnectionString());
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("id", id);
        await command.ExecuteNonQueryAsync();
    }

    private static async Task<TestTrip> ImportTrip(
        HttpClient client,
        int seatCount = 1,
        bool allowPayLater = true,
        string status = "SCHEDULED",
        Guid? organizationId = null,
        Guid? driverUserId = null)
    {
        var tripId = Guid.CreateVersion7();
        var origin = Guid.CreateVersion7();
        var destination = Guid.CreateVersion7();
        var sourceSeats = Enumerable.Range(1, seatCount).Select(_ => Guid.CreateVersion7()).ToArray();
        var bus = JsonSerializer.Serialize(new
        {
            seats = sourceSeats.Select((id, index) => new { id, code = $"{index + 1}A", deck = 1, row = index + 1, column = 1, type = "STANDARD", active = true })
        });
        var fare = JsonSerializer.Serialize(new { baseFare = 150000, allowPayLater, policyVersion = "cancel-mvp-v1" });
        var response = await client.PostAsJsonAsync("/api/v1/internal/trips/published", new
        {
            tripId,
            organizationId = organizationId ?? Guid.CreateVersion7(),
            routeId = Guid.CreateVersion7(),
            busId = Guid.CreateVersion7(),
            originStopId = origin,
            destinationStopId = destination,
            departureAt = DateTimeOffset.UtcNow.AddDays(3),
            arrivalAt = DateTimeOffset.UtcNow.AddDays(3).AddHours(4),
            currency = "VND",
            status,
            sourceTripVersion = 1L,
            routeSnapshot = "{}",
            busSnapshot = bus,
            farePolicySnapshot = fare,
            driverUserId
        });
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var token = TestJwt.Mint(Guid.CreateVersion7(), ["CUSTOMER"]);
        var seats = await Send(client, HttpMethod.Get, $"/api/v1/trips/{tripId}/seats", null, token);
        Assert.Equal(HttpStatusCode.OK, seats.Response.StatusCode);
        return new TestTrip(
            tripId,
            origin,
            destination,
            seats.Body.GetProperty("seats").EnumerateArray().Select(item => item.GetProperty("id").GetGuid()).ToArray());
    }

    private static object HoldBody(TestTrip trip, IReadOnlyList<Guid> seatIds) =>
        new { seatIds, pickupStopId = trip.OriginId, dropoffStopId = trip.DestinationId };

    private static object Passenger(TestTrip trip, Guid seatId, string fullName) =>
        new { seatId, fullName, pickupStopId = trip.OriginId, dropoffStopId = trip.DestinationId };

    private static Task<(HttpResponseMessage Response, JsonElement Body)> CreateHold(HttpClient client, TestTrip trip, IReadOnlyList<Guid> seats, string token) =>
        Send(client, HttpMethod.Post, $"/api/v1/trips/{trip.TripId}/seat-holds", HoldBody(trip, seats), token, Guid.CreateVersion7().ToString("N"));

    private static Task<(HttpResponseMessage Response, JsonElement Body)> CreateBooking(
        HttpClient client,
        TestTrip trip,
        string holdToken,
        string bearer,
        long total,
        string channel,
        IReadOnlyList<object> passengers) =>
        Send(client, HttpMethod.Post, "/api/v1/bookings", new
        {
            holdToken,
            contact = new { fullName = "Nguyen Van A", email = "a@example.test", phone = "+84911111111" },
            passengers,
            expectedTotal = total,
            currency = "VND",
            paymentChannel = channel
        }, bearer, Guid.CreateVersion7().ToString("N"));

    private sealed record TestTrip(Guid TripId, Guid OriginId, Guid DestinationId, IReadOnlyList<Guid> SeatIds);

    private static async Task<(HttpResponseMessage Response, JsonElement Body)> Send(HttpClient client, HttpMethod method, string path, object? body, string? bearer = null, string? idem = null)
    {
        using var request = new HttpRequestMessage(method, path);
        if (body is not null) request.Content = JsonContent.Create(body);
        if (bearer is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        if (idem is not null) request.Headers.Add("Idempotency-Key", idem);
        var response = await client.SendAsync(request);
        var text = await response.Content.ReadAsStringAsync();
        return (response, string.IsNullOrWhiteSpace(text) ? default : JsonSerializer.Deserialize<JsonElement>(text));
    }
}
