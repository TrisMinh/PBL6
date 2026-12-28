using System.Text.Json;
using BusTicketPlatform.BuildingBlocks.Messaging;
using BusTicketPlatform.Booking.Application;
using BusTicketPlatform.BuildingBlocks.Ids;
using Npgsql;
using System.Text.Json.Nodes;

namespace BusTicketPlatform.Booking.Infrastructure.Persistence;

public sealed partial class BookingRepository(BookingDatabaseOptions options, IIdGenerator ids) : IBookingRepository
{
    public async Task ChangeDriverAsync(DriverChangedMessage message, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var cmd = new NpgsqlCommand("""
            WITH applied AS (
              UPDATE trip_snapshots SET fare_policy_snapshot = COALESCE(fare_policy_snapshot, '{}'::jsonb)
                || jsonb_build_object('driverUserId', @driver::text, 'driverAssignmentVersion', @version),
                updated_at = NOW()
              WHERE trip_id = @trip AND organization_id_external = @org
                AND COALESCE((fare_policy_snapshot->>'driverAssignmentVersion')::bigint, 0) < @version
              RETURNING trip_id
            )
            SELECT EXISTS (SELECT 1 FROM trip_snapshots WHERE trip_id = @trip AND organization_id_external = @org);
            """, connection);
        cmd.Parameters.AddWithValue("trip", message.TripId);
        cmd.Parameters.AddWithValue("org", message.OrganizationId);
        cmd.Parameters.AddWithValue("driver", message.DriverUserId);
        cmd.Parameters.AddWithValue("version", message.Version);
        if (await cmd.ExecuteScalarAsync(cancellationToken) is not true)
            throw new InvalidOperationException("Waiting for trip publication before driver reassignment.");
    }

    public async Task ImportTripAsync(TripPublishedMessage message, IReadOnlyList<InventorySeat> seats, CancellationToken cancellationToken)
    {
        var normalizedStatus = message.Status == "DRAFT" ? "SCHEDULED" : message.Status;
        var sellable = normalizedStatus is "SCHEDULED" or "BOARDING";
        var fareSnapshot = AddDriverAssignment(message.FarePolicySnapshot, message.DriverUserId);
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await using (var upsert = new NpgsqlCommand("""
            INSERT INTO trip_snapshots (
              trip_id, organization_id_external, route_id_external, bus_id_external, origin_stop_id_external,
              destination_stop_id_external, departure_at, arrival_at, currency, status, sellable, source_trip_version,
              route_snapshot, bus_snapshot, fare_policy_snapshot, created_at, updated_at)
            VALUES (
              @id, @org, @route, @bus, @origin, @dest, @dep, @arr, @currency, @status, @sellable, @version,
              CAST(@routeSnap AS jsonb), CAST(@busSnap AS jsonb), CAST(@fareSnap AS jsonb), NOW(), NOW())
            ON CONFLICT (trip_id) DO UPDATE
              SET status = EXCLUDED.status,
                  sellable = EXCLUDED.sellable,
                  source_trip_version = GREATEST(trip_snapshots.source_trip_version, EXCLUDED.source_trip_version),
                  fare_policy_snapshot = CASE WHEN trip_snapshots.fare_policy_snapshot ? 'driverAssignmentVersion'
                      THEN trip_snapshots.fare_policy_snapshot ELSE EXCLUDED.fare_policy_snapshot END,
                  updated_at = NOW();
            """, connection, tx))
        {
            upsert.Parameters.AddWithValue("id", message.TripId);
            upsert.Parameters.AddWithValue("org", message.OrganizationId);
            upsert.Parameters.AddWithValue("route", message.RouteId);
            upsert.Parameters.AddWithValue("bus", message.BusId);
            upsert.Parameters.AddWithValue("origin", message.OriginStopId);
            upsert.Parameters.AddWithValue("dest", message.DestinationStopId);
            upsert.Parameters.AddWithValue("dep", message.DepartureAt.UtcDateTime);
            upsert.Parameters.AddWithValue("arr", message.ArrivalAt.UtcDateTime);
            upsert.Parameters.AddWithValue("currency", message.Currency);
            upsert.Parameters.AddWithValue("status", normalizedStatus);
            upsert.Parameters.AddWithValue("sellable", sellable);
            upsert.Parameters.AddWithValue("version", message.SourceTripVersion);
            upsert.Parameters.AddWithValue("routeSnap", message.RouteSnapshot ?? "{}");
            upsert.Parameters.AddWithValue("busSnap", message.BusSnapshot ?? "{}");
            upsert.Parameters.AddWithValue("fareSnap", fareSnapshot);
            await upsert.ExecuteNonQueryAsync(cancellationToken);
        }

        foreach (var seat in seats)
        {
            await using var insert = new NpgsqlCommand("""
                INSERT INTO trip_seats (
                  id, trip_id, source_seat_id_external, seat_code, seat_type, deck, row_no, column_no, price, status, updated_at)
                VALUES (@id, @trip, @source, @code, @type, @deck, @row, @col, @price, @status, NOW())
                ON CONFLICT (trip_id, source_seat_id_external) DO NOTHING;
                """, connection, tx);
            insert.Parameters.AddWithValue("id", seat.Id);
            insert.Parameters.AddWithValue("trip", seat.TripId);
            insert.Parameters.AddWithValue("source", seat.SourceSeatId);
            insert.Parameters.AddWithValue("code", seat.Code);
            insert.Parameters.AddWithValue("type", seat.Type);
            insert.Parameters.AddWithValue("deck", (short)seat.Deck);
            insert.Parameters.AddWithValue("row", (short)seat.Row);
            insert.Parameters.AddWithValue("col", (short)seat.Column);
            insert.Parameters.AddWithValue("price", seat.Price);
            insert.Parameters.AddWithValue("status", seat.Status);
            await insert.ExecuteNonQueryAsync(cancellationToken);
        }

        await tx.CommitAsync(cancellationToken);
    }

    public async Task ApplyTripStatusAsync(Guid tripId, string status, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await using (var trip = new NpgsqlCommand("""
            UPDATE trip_snapshots
            SET status = @status,
                sellable = @status IN ('SCHEDULED', 'BOARDING'),
                updated_at = NOW()
            WHERE trip_id = @trip;
            """, connection, tx))
        {
            trip.Parameters.AddWithValue("trip", tripId);
            trip.Parameters.AddWithValue("status", status);
            await trip.ExecuteNonQueryAsync(cancellationToken);
        }

        if (status is not ("SCHEDULED" or "BOARDING"))
        {
            await using var release = new NpgsqlCommand("""
                WITH released_holds AS (
                  UPDATE seat_holds
                  SET status = 'RELEASED', released_at = NOW(), row_version = row_version + 1
                  WHERE trip_id = @trip AND status = 'ACTIVE'
                  RETURNING id
                )
                UPDATE trip_seats s
                SET status = 'AVAILABLE', active_hold_id = NULL, updated_at = NOW(), row_version = row_version + 1
                FROM released_holds h
                WHERE s.active_hold_id = h.id;
                """, connection, tx);
            release.Parameters.AddWithValue("trip", tripId);
            await release.ExecuteNonQueryAsync(cancellationToken);
        }

        if (status == "CANCELLED")
            await CancelTripBookingsAsync(connection, tx, tripId, cancellationToken);

        await tx.CommitAsync(cancellationToken);
    }

    private static async Task CancelTripBookingsAsync(NpgsqlConnection db, NpgsqlTransaction tx, Guid tripId, CancellationToken ct)
    {
        // Serialize with payment capture, customer cancellation and refund completion before reading seats.
        await using var cmd = new NpgsqlCommand("""
            SELECT id FROM bookings WHERE trip_id=@trip AND status IN ('CONFIRMED','PAID','REFUND_PENDING','PENDING_PAYMENT')
            ORDER BY id FOR UPDATE;

            WITH affected AS MATERIALIZED (
                SELECT b.id, b.currency, b.organization_id_external, b.status,
                    CASE WHEN b.status IN ('PAID','REFUND_PENDING') THEN
                        coalesce(sum(i.line_total) FILTER (WHERE t.status IN ('ISSUED','CHECKED_IN')),0)::bigint
                        ELSE 0 END AS amount,
                    gen_random_uuid() AS request_id
                FROM bookings b
                LEFT JOIN tickets t ON t.booking_id=b.id
                LEFT JOIN booking_items i ON i.id=t.booking_item_id
                WHERE b.trip_id=@trip AND b.status IN ('CONFIRMED','PAID','REFUND_PENDING','PENDING_PAYMENT')
                GROUP BY b.id
                HAVING b.status='PENDING_PAYMENT' OR bool_or(t.status IN ('ISSUED','CHECKED_IN'))
                    OR (b.status='CONFIRMED' AND count(t.id)=0)
            ), cancelled AS (
                UPDATE tickets t SET status='CANCELLED', cancelled_at=clock_timestamp(), row_version=t.row_version+1,
                    refund_request_id=CASE WHEN a.amount>0 THEN a.request_id END
                FROM affected a WHERE t.booking_id=a.id AND t.status IN ('ISSUED','CHECKED_IN')
            ), released AS (
                UPDATE trip_seats s SET status='AVAILABLE', active_booking_item_id=NULL,
                    updated_at=now(), row_version=s.row_version+1
                FROM booking_items i JOIN affected a ON a.id=i.booking_id WHERE s.active_booking_item_id=i.id
            ), changed AS (
                UPDATE bookings b SET
                    status=CASE WHEN a.amount>0 OR a.status='REFUND_PENDING' THEN 'REFUND_PENDING' ELSE 'CANCELLED' END,
                    cancelled_at=coalesce(b.cancelled_at,now()), cancellation_fee=coalesce(b.cancellation_fee,0),
                    refund_amount=coalesce(b.refund_amount,0)+a.amount, updated_at=now(), row_version=b.row_version+1
                FROM affected a WHERE b.id=a.id
            ), mail AS (
                INSERT INTO email_outbox(job_key,source_id,kind,refund)
                SELECT 'trip:'||id,id,'trip',amount FROM affected ON CONFLICT DO NOTHING
            )
            INSERT INTO outbox_messages(id,message_type,schema_version,aggregate_id,payload,correlation_id,occurred_at,attempt_count)
            SELECT request_id,'RefundRequested',1,id,
                jsonb_build_object('eventId',request_id,'eventType','RefundRequested','version',1,
                  'occurredAt',now(),'producer','booking','correlationId',@trip,'aggregateId',id,
                  'tenantId',organization_id_external,'payload',jsonb_build_object(
                    'bookingId',id,'paymentId','00000000-0000-0000-0000-000000000000',
                    'amount',amount,'currency',currency,'reason','TRIP_CANCELLED')),
                @trip,now(),0
            FROM affected WHERE amount>0;
            """, db, tx);
        cmd.Parameters.AddWithValue("trip", tripId);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    public async Task ExpireHoldsAsync(CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await using (var bookings = new NpgsqlCommand("""
            WITH expired_bookings AS (
              UPDATE bookings
              SET status = 'EXPIRED', updated_at = NOW(), row_version = row_version + 1
              WHERE status = 'PENDING_PAYMENT' AND expires_at <= NOW()
              RETURNING id
            ), expired_items AS (
              SELECT i.id
              FROM booking_items i
              JOIN expired_bookings b ON b.id = i.booking_id
            )
            UPDATE trip_seats s
            SET status = 'AVAILABLE', active_booking_item_id = NULL, updated_at = NOW(), row_version = row_version + 1
            FROM expired_items i
            WHERE s.active_booking_item_id = i.id;
            """, connection, tx))
        {
            await bookings.ExecuteNonQueryAsync(cancellationToken);
        }

        await using (var command = new NpgsqlCommand("""
            WITH expired AS (
              UPDATE seat_holds
              SET status = 'EXPIRED', released_at = NOW(), row_version = row_version + 1
              WHERE status = 'ACTIVE' AND expires_at <= NOW()
              RETURNING id
            )
            UPDATE trip_seats s
            SET status = 'AVAILABLE', active_hold_id = NULL, updated_at = NOW(), row_version = row_version + 1
            FROM expired
            WHERE s.active_hold_id = expired.id;
            """, connection, tx))
        {
            await command.ExecuteNonQueryAsync(cancellationToken);
        }

        await tx.CommitAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<InventorySeat>> ListSeatsAsync(Guid tripId, CancellationToken cancellationToken) =>
        await QuerySeats("SELECT id, trip_id, source_seat_id_external, seat_code, seat_type, deck, row_no, column_no, price, status, row_version FROM trip_seats WHERE trip_id = @trip ORDER BY deck, row_no, column_no", tripId, cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, int>> AvailableSeatsAsync(Guid[] tripIds, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT s.trip_id, COUNT(*)::int
            FROM trip_seats s
            LEFT JOIN seat_holds h ON h.id = s.active_hold_id
            LEFT JOIN booking_items i ON i.id = s.active_booking_item_id
            LEFT JOIN bookings b ON b.id = i.booking_id
            WHERE s.trip_id = ANY(@trips) AND (
                s.status = 'AVAILABLE'
                OR (h.status = 'ACTIVE' AND h.expires_at <= NOW())
                OR (b.status = 'PENDING_PAYMENT' AND b.expires_at <= NOW())
            )
            GROUP BY s.trip_id
            """, connection);
        command.Parameters.AddWithValue("trips", tripIds);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var counts = tripIds.ToDictionary(id => id, _ => 0);
        while (await reader.ReadAsync(cancellationToken))
            counts[reader.GetGuid(0)] = reader.GetInt32(1);
        return counts;
    }

    public async Task<TripSnapshot?> GetTripAsync(Guid tripId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT trip_id, organization_id_external, origin_stop_id_external, destination_stop_id_external, departure_at,
                   sellable, status, currency,
                   COALESCE(fare_policy_snapshot->>'allowPayLater', 'false') = 'true',
                   COALESCE(fare_policy_snapshot->>'policyVersion', 'cancel-mvp-v1'),
                   NULLIF(fare_policy_snapshot->>'driverUserId', '')::uuid
            FROM trip_snapshots WHERE trip_id = @id;
            """, connection);
        command.Parameters.AddWithValue("id", tripId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return null;
        }

        return new TripSnapshot(
            reader.GetGuid(0),
            reader.GetGuid(1),
            reader.GetGuid(2),
            reader.GetGuid(3),
            new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(4), DateTimeKind.Utc)),
            reader.GetBoolean(5),
            reader.GetString(6),
            reader.GetString(7),
            reader.GetBoolean(8),
            reader.GetString(9),
            reader.IsDBNull(10) ? null : reader.GetGuid(10));
    }

    public async Task<SeatHoldRecord?> CreateHoldAsync(SeatHoldRecord hold, IReadOnlyList<Guid> seatIds, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await LockCustomerInventoryAsync(connection, tx, hold.CustomerId, cancellationToken);
        if (hold.VerifiedPhoneKey is not null)
        {
            await using var phoneLock = new NpgsqlCommand("SELECT pg_advisory_xact_lock(hashtextextended('booking-phone:' || @phone,0));", connection, tx);
            phoneLock.Parameters.AddWithValue("phone", hold.VerifiedPhoneKey);
            await phoneLock.ExecuteNonQueryAsync(cancellationToken);
        }
        await CheckHoldAllowanceAsync(connection, tx, hold, seatIds.Count, replacing: false, cancellationToken);
        await using (var lockSeats = new NpgsqlCommand("""
            SELECT id, price FROM trip_seats
            WHERE trip_id = @trip AND id = ANY(@ids) AND status = 'AVAILABLE'
            ORDER BY id
            FOR UPDATE;
            """, connection, tx))
        {
            lockSeats.Parameters.AddWithValue("trip", hold.TripId);
            lockSeats.Parameters.AddWithValue("ids", seatIds.ToArray());
            await using var reader = await lockSeats.ExecuteReaderAsync(cancellationToken);
            var prices = new Dictionary<Guid, long>();
            while (await reader.ReadAsync(cancellationToken))
            {
                prices[reader.GetGuid(0)] = reader.GetInt64(1);
            }

            await reader.CloseAsync();
            if (prices.Count != seatIds.Count)
            {
                await tx.RollbackAsync(cancellationToken);
                return null;
            }

            var total = prices.Values.Sum();
            await using (var insert = new NpgsqlCommand("""
                INSERT INTO seat_holds (
                  id, trip_id, customer_id_external, idempotency_key, hold_token_hash, status, total_amount, currency,
                  created_at, expires_at, verified_phone_key)
                VALUES (@id, @trip, @customer, @idem, @hash, 'ACTIVE', @total, @currency, NOW(), NOW() + INTERVAL '10 minutes', @phone)
                RETURNING created_at, expires_at;
                """, connection, tx))
            {
                insert.Parameters.AddWithValue("id", hold.Id);
                insert.Parameters.AddWithValue("trip", hold.TripId);
                insert.Parameters.AddWithValue("customer", hold.CustomerId);
                insert.Parameters.AddWithValue("idem", hold.IdempotencyKey);
                insert.Parameters.AddWithValue("hash", hold.TokenHash);
                insert.Parameters.AddWithValue("total", total);
                insert.Parameters.AddWithValue("currency", hold.Currency);
                insert.Parameters.AddWithValue("phone", NpgsqlTypes.NpgsqlDbType.Text, (object?)hold.VerifiedPhoneKey ?? DBNull.Value);
                await using var created = await insert.ExecuteReaderAsync(cancellationToken);
                await created.ReadAsync(cancellationToken);
                var createdAt = new DateTimeOffset(DateTime.SpecifyKind(created.GetDateTime(0), DateTimeKind.Utc));
                var expires = new DateTimeOffset(DateTime.SpecifyKind(created.GetDateTime(1), DateTimeKind.Utc));
                await created.CloseAsync();

                foreach (var seatId in seatIds)
                {
                    await using var item = new NpgsqlCommand("""
                        INSERT INTO seat_hold_items (seat_hold_id, trip_seat_id, seat_code, unit_price)
                        SELECT @hold, id, seat_code, price FROM trip_seats WHERE id = @seat;
                        """, connection, tx);
                    item.Parameters.AddWithValue("hold", hold.Id);
                    item.Parameters.AddWithValue("seat", seatId);
                    await item.ExecuteNonQueryAsync(cancellationToken);
                    await using var update = new NpgsqlCommand("""
                        UPDATE trip_seats SET status = 'HELD', active_hold_id = @hold, updated_at = NOW() WHERE id = @seat;
                        """, connection, tx);
                    update.Parameters.AddWithValue("hold", hold.Id);
                    update.Parameters.AddWithValue("seat", seatId);
                    await update.ExecuteNonQueryAsync(cancellationToken);
                }

                await tx.CommitAsync(cancellationToken);
                var seats = await ListSeatsByIds(seatIds, cancellationToken);
                return hold with { TotalAmount = total, CreatedAt = createdAt, ExpiresAt = expires, Seats = seats };
            }
        }
    }

    public async Task<SeatHoldRecord?> ReplaceHoldAsync(SeatHoldRecord hold, IReadOnlyList<Guid> seatIds, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await LockCustomerInventoryAsync(connection, tx, hold.CustomerId, cancellationToken);
        await CheckHoldAllowanceAsync(connection, tx, hold, seatIds.Count, replacing: true, cancellationToken);
        await using (var guard = new NpgsqlCommand("SELECT id FROM seat_holds WHERE id=@hold AND customer_id_external=@owner AND status='ACTIVE' AND expires_at>clock_timestamp() FOR UPDATE", connection, tx))
        {
            guard.Parameters.AddWithValue("hold",hold.Id);
            guard.Parameters.AddWithValue("owner",hold.CustomerId);
            if(await guard.ExecuteScalarAsync(cancellationToken) is null) return null;
        }
        var prices = new Dictionary<Guid,long>();
        await using (var locks = new NpgsqlCommand("SELECT id,price,status,active_hold_id FROM trip_seats WHERE trip_id=@trip AND (id=ANY(@ids) OR active_hold_id=@hold) ORDER BY id FOR UPDATE", connection, tx))
        {
            locks.Parameters.AddWithValue("trip",hold.TripId);
            locks.Parameters.AddWithValue("ids",seatIds.ToArray());
            locks.Parameters.AddWithValue("hold",hold.Id);
            await using var reader=await locks.ExecuteReaderAsync(cancellationToken);
            while(await reader.ReadAsync(cancellationToken))
            {
                var id=reader.GetGuid(0);
                if(seatIds.Contains(id) && (reader.GetString(2)=="AVAILABLE" || reader.GetString(2)=="HELD" && !reader.IsDBNull(3) && reader.GetGuid(3)==hold.Id)) prices[id]=reader.GetInt64(1);
            }
        }
        if(prices.Count!=seatIds.Count) return null;
        await using (var update = new NpgsqlCommand("""
            UPDATE trip_seats SET status='AVAILABLE',active_hold_id=NULL,updated_at=NOW(),row_version=row_version+1 WHERE active_hold_id=@hold AND NOT(id=ANY(@ids));
            DELETE FROM seat_hold_items WHERE seat_hold_id=@hold;
            INSERT INTO seat_hold_items(seat_hold_id,trip_seat_id,seat_code,unit_price) SELECT @hold,id,seat_code,price FROM trip_seats WHERE id=ANY(@ids) AND trip_id=@trip;
            UPDATE trip_seats SET status='HELD',active_hold_id=@hold,updated_at=NOW(),row_version=row_version+1 WHERE id=ANY(@ids) AND trip_id=@trip;
            UPDATE seat_holds SET total_amount=@total WHERE id=@hold;
            """,connection,tx))
        {
            update.Parameters.AddWithValue("hold",hold.Id);
            update.Parameters.AddWithValue("trip",hold.TripId);
            update.Parameters.AddWithValue("ids",seatIds.ToArray());
            update.Parameters.AddWithValue("total",prices.Values.Sum());
            await update.ExecuteNonQueryAsync(cancellationToken);
        }
        await tx.CommitAsync(cancellationToken);
        return hold with {TotalAmount=prices.Values.Sum(),Seats=await ListSeatsByIds(seatIds,cancellationToken)};
    }

    private static async Task LockCustomerInventoryAsync(NpgsqlConnection connection, NpgsqlTransaction tx, Guid customer, CancellationToken ct)
    {
        await using var command = new NpgsqlCommand("SELECT pg_advisory_xact_lock(hashtextextended('booking-customer:' || CAST(@customer AS text), 0));", connection, tx);
        command.Parameters.AddWithValue("customer", customer);
        await command.ExecuteNonQueryAsync(ct);
    }

    private static async Task CheckHoldAllowanceAsync(NpgsqlConnection connection, NpgsqlTransaction tx, SeatHoldRecord hold, int requested, bool replacing, CancellationToken ct)
    {
        await using var command = new NpgsqlCommand("""
            WITH cancellations AS (
                SELECT released_at FROM seat_holds
                WHERE customer_id_external=@customer AND trip_id=@trip AND customer_cancelled
                  AND released_at>NOW()-INTERVAL '30 minutes'
            )
            SELECT
              EXISTS (SELECT 1 FROM seat_holds WHERE customer_id_external=@customer AND trip_id=@trip AND id<>@id AND status='ACTIVE' AND expires_at>NOW()),
              (SELECT COUNT(*) FROM booking_items i JOIN bookings b ON b.id=i.booking_id
                JOIN trip_seats s ON s.active_booking_item_id=i.id
                WHERE b.customer_id_external=@customer AND b.trip_id=@trip
                  AND ((b.status='PENDING_PAYMENT' AND b.expires_at>NOW()) OR (b.status='CONFIRMED' AND b.payment_channel='PAY_LATER')))
                + (SELECT COUNT(*) FROM seat_hold_items i JOIN seat_holds h ON h.id=i.seat_hold_id
                    WHERE h.customer_id_external=@customer AND h.trip_id=@trip AND h.id<>@id AND h.status='ACTIVE' AND h.expires_at>NOW()),
              CASE WHEN (SELECT COUNT(*) FROM cancellations)>=4
                THEN COALESCE((SELECT GREATEST(0, CEIL(EXTRACT(EPOCH FROM (MAX(released_at)+INTERVAL '5 minutes'-NOW()))))::int FROM cancellations),0)
                ELSE 0 END,
              (SELECT COUNT(*) FROM seat_holds WHERE
                (customer_id_external=@customer OR verified_phone_key=@phone) AND created_at>NOW()-INTERVAL '10 minutes');
            """, connection, tx);
        command.Parameters.AddWithValue("customer", hold.CustomerId);
        command.Parameters.AddWithValue("trip", hold.TripId);
        command.Parameters.AddWithValue("id", hold.Id);
        command.Parameters.AddWithValue("phone", NpgsqlTypes.NpgsqlDbType.Text, (object?)hold.VerifiedPhoneKey ?? DBNull.Value);
        await using var reader = await command.ExecuteReaderAsync(ct);
        await reader.ReadAsync(ct);
        if (!replacing && reader.GetBoolean(0))
            throw new SeatHoldPolicyException("ACTIVE_SEAT_HOLD", "Bạn đang có lượt giữ ghế trên chuyến này. Hãy tiếp tục lượt hiện tại.", 409);
        if (reader.GetInt64(1) + requested > BookingPolicy.MaxUnpaidSeatsPerTrip)
            throw new SeatHoldPolicyException("SEAT_HOLD_LIMIT", $"Bạn có thể giữ tối đa {BookingPolicy.MaxUnpaidSeatsPerTrip} ghế chưa thanh toán trên mỗi chuyến.", 409);
        if (!replacing && reader.GetInt32(2) > 0)
            throw new SeatHoldPolicyException("SEAT_HOLD_COOLDOWN", "Bạn đã hủy 4 phiên đặt ghế trên chuyến này trong 30 phút.", 429, reader.GetInt32(2));
        if (!replacing && reader.GetInt64(3) >= 12)
            throw new SeatHoldPolicyException("RATE_LIMITED", "Bạn đã tạo nhiều lượt giữ ghế. Vui lòng thử lại sau.", 429);
    }

    public Task<SeatHoldRecord?> GetHoldByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        ReadHoldAsync(tokenHash, null, null, null, cancellationToken);

    public Task<SeatHoldRecord?> GetOwnedHoldAsync(Guid customerId, Guid? tripId, Guid? holdId, CancellationToken cancellationToken) =>
        ReadHoldAsync(null, customerId, tripId, holdId, cancellationToken);

    private async Task<SeatHoldRecord?> ReadHoldAsync(string? tokenHash, Guid? customerId, Guid? tripIdFilter, Guid? holdIdFilter, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT id, trip_id, customer_id_external, idempotency_key, hold_token_hash, status, total_amount, currency, created_at, expires_at
            FROM seat_holds
            WHERE (@hash IS NOT NULL AND hold_token_hash=@hash)
               OR (customer_id_external=@customer AND (id=@hold OR
                   (trip_id=@trip AND status='ACTIVE' AND expires_at>NOW())))
            ORDER BY created_at DESC, id DESC LIMIT 1;
            """, connection, tx);
        command.Parameters.AddWithValue("hash", NpgsqlTypes.NpgsqlDbType.Text, (object?)tokenHash ?? DBNull.Value);
        command.Parameters.AddWithValue("customer", NpgsqlTypes.NpgsqlDbType.Uuid, (object?)customerId ?? DBNull.Value);
        command.Parameters.AddWithValue("trip", NpgsqlTypes.NpgsqlDbType.Uuid, (object?)tripIdFilter ?? DBNull.Value);
        command.Parameters.AddWithValue("hold", NpgsqlTypes.NpgsqlDbType.Uuid, (object?)holdIdFilter ?? DBNull.Value);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return null;
        }

        var holdId = reader.GetGuid(0);
        var tripId = reader.GetGuid(1);
        var customer = reader.GetGuid(2);
        var idem = reader.GetString(3);
        var hash = reader.GetString(4);
        var status = reader.GetString(5);
        var total = reader.GetInt64(6);
        var currency = reader.GetString(7);
        var created = new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(8), DateTimeKind.Utc));
        var expires = new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(9), DateTimeKind.Utc));
        await reader.CloseAsync();
        await using var items = new NpgsqlCommand("""
            SELECT s.id, s.trip_id, s.source_seat_id_external, s.seat_code, s.seat_type, s.deck, s.row_no, s.column_no, s.price, s.status, s.row_version
            FROM trip_seats s JOIN seat_hold_items i ON i.trip_seat_id = s.id
            WHERE i.seat_hold_id = @hold ORDER BY s.deck, s.row_no, s.column_no;
            """, connection, tx);
        items.Parameters.AddWithValue("hold", holdId);
        var seats = await ReadSeats(items, cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return new SeatHoldRecord(holdId, tripId, customer, idem, hash, "", status, total, currency, created, expires, seats);
    }

    public async Task<bool> ReleaseHoldAsync(SeatHoldRecord hold, bool cancelSession, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await LockCustomerInventoryAsync(connection, tx, hold.CustomerId, cancellationToken);
        await using var command = new NpgsqlCommand("""
            WITH released AS (
                UPDATE seat_holds SET status = CASE WHEN expires_at > statement_timestamp() THEN 'RELEASED' ELSE 'EXPIRED' END,
                    released_at = statement_timestamp(),
                    customer_cancelled = @cancel AND expires_at > statement_timestamp()
                WHERE id = @id AND status = 'ACTIVE'
                RETURNING id
            ), freed AS (
                UPDATE trip_seats SET status = 'AVAILABLE', active_hold_id = NULL, updated_at = statement_timestamp()
                WHERE active_hold_id IN (SELECT id FROM released)
            )
            SELECT NOT EXISTS (SELECT 1 FROM seat_holds WHERE id = @id AND status = 'CONSUMED');
            """, connection, tx);
        command.Parameters.AddWithValue("id", hold.Id);
        command.Parameters.AddWithValue("cancel", cancelSession);
        var released = (bool)(await command.ExecuteScalarAsync(cancellationToken))!;
        await tx.CommitAsync(cancellationToken);
        return released;
    }

    public async Task<BookingRecord?> CreateBookingAsync(BookingRecord booking, IReadOnlyList<BookingItemRecord> items, IReadOnlyList<PassengerRecord> passengers, Guid holdId, CancellationToken cancellationToken, bool newAccount = false)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await LockCustomerInventoryAsync(connection, tx, booking.CustomerId, cancellationToken);
        if (booking.PaymentChannel == "PAY_LATER")
        {
            await using var risk = new NpgsqlCommand("""
                SELECT (@newAccount AND (
                    t.departure_at <= NOW() + INTERVAL '2 hours' OR
                    (SELECT COUNT(*) FROM trip_seats s WHERE s.trip_id=t.trip_id AND s.status='AVAILABLE') < 8
                )) OR (
                    SELECT COUNT(*) >= 2 FROM seat_holds h LEFT JOIN bookings b ON b.seat_hold_id=h.id
                    WHERE h.customer_id_external=@customer
                        AND (h.status='EXPIRED' OR b.status='EXPIRED')
                        AND (CASE WHEN b.status='EXPIRED' THEN b.expires_at
                            WHEN h.status='EXPIRED' THEN h.expires_at ELSE h.released_at END)>NOW()-INTERVAL '30 minutes'
                )
                FROM trip_snapshots t WHERE t.trip_id=@trip;
                """, connection, tx);
            risk.Parameters.AddWithValue("newAccount", newAccount);
            risk.Parameters.AddWithValue("customer", booking.CustomerId);
            risk.Parameters.AddWithValue("trip", booking.TripId);
            if (await risk.ExecuteScalarAsync(cancellationToken) is true)
                throw new SeatHoldPolicyException("PREPAID_REQUIRED", "Lượt đặt này cần thanh toán trước. Ghế vẫn được giữ đến giờ hết hạn.", 409);
        }
        try
        {
        if (booking.CouponCode is not null)
        {
            // Lock the rule until commit: an admin cannot change its terms mid-booking.
            await using var couponCheck = new NpgsqlCommand("""
                SELECT 1 FROM coupons WHERE code=@coupon AND active AND starts_at<=NOW() AND expires_at>NOW()
                  AND (organization_id IS NULL OR organization_id=@org) AND minimum<=@subtotal
                  AND LEAST(cap, FLOOR(@subtotal::numeric * percent / 100)::bigint)=@discount FOR SHARE;
                """, connection, tx);
            couponCheck.Parameters.AddWithValue("coupon", booking.CouponCode);
            couponCheck.Parameters.AddWithValue("org", booking.OrganizationId);
            couponCheck.Parameters.AddWithValue("subtotal", booking.Subtotal);
            couponCheck.Parameters.AddWithValue("discount", booking.Discount);
            if (await couponCheck.ExecuteScalarAsync(cancellationToken) is null) throw new CouponUnavailableException();
        }
        await using (var deferred = new NpgsqlCommand("SET CONSTRAINTS ALL DEFERRED;", connection, tx))
        {
            await deferred.ExecuteNonQueryAsync(cancellationToken);
        }
        await using (var consume = new NpgsqlCommand("""
            UPDATE seat_holds SET status = 'CONSUMED', consumed_at = NOW()
            WHERE id = @id AND status = 'ACTIVE' AND expires_at > clock_timestamp()
              AND ARRAY(SELECT trip_seat_id FROM seat_hold_items WHERE seat_hold_id=@id ORDER BY trip_seat_id)
                  = ARRAY(SELECT unnest(@seats) ORDER BY 1);
            """, connection, tx))
        {
            consume.Parameters.AddWithValue("id", holdId);
            consume.Parameters.AddWithValue("seats", items.Select(item => item.TripSeatId).ToArray());
            if (await consume.ExecuteNonQueryAsync(cancellationToken) != 1)
            {
                await tx.RollbackAsync(cancellationToken);
                return null;
            }
        }

        await using (var insert = new NpgsqlCommand("""
            INSERT INTO bookings (
              id, booking_code, seat_hold_id, trip_id, organization_id_external, customer_id_external, contact_name,
              contact_email, contact_phone, payment_channel, status, subtotal_amount, discount_amount, service_fee_amount,
              total_amount, currency, expires_at, created_at, updated_at, coupon_code)
            VALUES (
              @id, @code, @hold, @trip, @org, @customer, @name, @email, @phone, @channel, @status, @sub, @discount, 0,
              @total, @currency, @expires, NOW(), NOW(), @coupon);
            """, connection, tx))
        {
            insert.Parameters.AddWithValue("id", booking.Id);
            insert.Parameters.AddWithValue("code", booking.Code);
            insert.Parameters.AddWithValue("hold", holdId);
            insert.Parameters.AddWithValue("trip", booking.TripId);
            insert.Parameters.AddWithValue("org", booking.OrganizationId);
            insert.Parameters.AddWithValue("customer", booking.CustomerId);
            insert.Parameters.AddWithValue("name", booking.ContactName);
            insert.Parameters.AddWithValue("email", booking.ContactEmail);
            insert.Parameters.AddWithValue("phone", booking.ContactPhone);
            insert.Parameters.AddWithValue("channel", booking.PaymentChannel);
            insert.Parameters.AddWithValue("status", booking.Status);
            insert.Parameters.AddWithValue("sub", booking.Subtotal);
            insert.Parameters.AddWithValue("discount", booking.Discount);
            insert.Parameters.AddWithValue("coupon", NpgsqlTypes.NpgsqlDbType.Varchar, (object?)booking.CouponCode ?? DBNull.Value);
            insert.Parameters.AddWithValue("total", booking.Total);
            insert.Parameters.AddWithValue("currency", booking.Currency);
            insert.Parameters.AddWithValue("expires", booking.ExpiresAt.UtcDateTime);
            await insert.ExecuteNonQueryAsync(cancellationToken);
        }

        foreach (var item in items)
        {
            await using var itemCmd = new NpgsqlCommand("""
                INSERT INTO booking_items (id, booking_id, trip_seat_id, source_seat_id_external, seat_code, unit_price, discount_amount, line_total, created_at)
                VALUES (@id, @booking, @seat, @source, @code, @price, @discount, @price - @discount, NOW());
                UPDATE trip_seats SET status = 'BOOKED', active_hold_id = NULL, active_booking_item_id = @id, updated_at = NOW()
                WHERE id = @seat;
                """, connection, tx);
            itemCmd.Parameters.AddWithValue("id", item.Id);
            itemCmd.Parameters.AddWithValue("booking", booking.Id);
            itemCmd.Parameters.AddWithValue("seat", item.TripSeatId);
            itemCmd.Parameters.AddWithValue("source", item.SourceSeatId);
            itemCmd.Parameters.AddWithValue("code", item.SeatCode);
            itemCmd.Parameters.AddWithValue("price", item.UnitPrice);
            itemCmd.Parameters.AddWithValue("discount", item.Discount);
            await itemCmd.ExecuteNonQueryAsync(cancellationToken);
        }

        foreach (var passenger in passengers)
        {
            await using var pax = new NpgsqlCommand("""
                INSERT INTO passengers (
                  id, booking_item_id, full_name, pickup_stop_id_external, dropoff_stop_id_external, document_type,
                  document_number_ciphertext, document_number_last4, created_at)
                VALUES (@id, @item, @name, @pickup, @dropoff, @docType, @cipher, @last4, NOW());
                """, connection, tx);
            pax.Parameters.AddWithValue("id", passenger.Id);
            pax.Parameters.AddWithValue("item", passenger.BookingItemId);
            pax.Parameters.AddWithValue("name", passenger.FullName);
            pax.Parameters.AddWithValue("pickup", passenger.PickupStopId);
            pax.Parameters.AddWithValue("dropoff", passenger.DropoffStopId);
            pax.Parameters.AddWithValue("docType", (object?)passenger.DocumentType ?? DBNull.Value);
            pax.Parameters.AddWithValue("cipher", (object?)passenger.DocumentCipher ?? DBNull.Value);
            pax.Parameters.AddWithValue("last4", (object?)passenger.Last4 ?? DBNull.Value);
            await pax.ExecuteNonQueryAsync(cancellationToken);
        }

        if (booking.PaymentChannel == "PREPAID")
        {
            await using var pending = new NpgsqlCommand("""
                INSERT INTO email_outbox(job_key,source_id,kind) VALUES ('pending:'||@id,@id,'pending')
                """, connection, tx);
            pending.Parameters.AddWithValue("id", booking.Id);
            await pending.ExecuteNonQueryAsync(cancellationToken);
        }
        await tx.CommitAsync(cancellationToken);
        return await GetBookingAsync(booking.Id, cancellationToken);
        }
        catch (PostgresException exception) when (exception.SqlState is "23505" or "23514" or "23503")
        {
            await tx.RollbackAsync(cancellationToken);
            return null;
        }
    }

    public async Task<BookingRecord?> GetBookingAsync(Guid bookingId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(BookingSelect + " WHERE b.id = @id;", connection);
        command.Parameters.AddWithValue("id", bookingId);
        var items = await ReadBookings(command, cancellationToken);
        return items.Count == 0 ? null : items[0];
    }

    public async Task<BookingRecord?> GetBookingByCodeAsync(string code, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(BookingSelect + " WHERE b.booking_code = @code;", connection);
        command.Parameters.AddWithValue("code", code);
        return (await ReadBookings(command, cancellationToken)).SingleOrDefault();
    }

    public Task<IReadOnlyList<BookingRecord>> ListBookingsForCustomerAsync(Guid customerId, int page, int size, CancellationToken cancellationToken) =>
        QueryBookings(BookingSelect + " WHERE b.customer_id_external = @id ORDER BY b.created_at DESC OFFSET @offset LIMIT @limit", customerId, page, size, cancellationToken);

    public Task<long> CountBookingsForCustomerAsync(Guid customerId, CancellationToken cancellationToken) =>
        CountAsync("SELECT COUNT(*) FROM bookings WHERE customer_id_external = @id", customerId, cancellationToken);

    public async Task<IReadOnlyList<BookingReference>> FindBookingReferencesAsync(
        string? search, Guid[] ids, Guid? organizationId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT id, booking_code, created_at FROM bookings
            WHERE (@org::uuid IS NULL OR organization_id_external = @org)
              AND (cardinality(@ids) = 0 OR id = ANY(@ids))
              AND (@search = '' OR strpos(lower(booking_code), lower(@search)) > 0);
            """, connection);
        command.Parameters.AddWithValue("org", (object?)organizationId ?? DBNull.Value);
        command.Parameters.AddWithValue("ids", ids);
        command.Parameters.AddWithValue("search", search ?? "");
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var items = new List<BookingReference>();
        while (await reader.ReadAsync(cancellationToken))
            items.Add(new BookingReference(reader.GetGuid(0), reader.GetString(1))
            {
                CreatedAt = reader.GetFieldValue<DateTimeOffset>(2)
            });
        return items;
    }

    public async Task<(IReadOnlyList<BookingRecord> Items, long Total)> SearchBookingsAsync(
        BookingListFilter filters, int page, int size, CancellationToken cancellationToken)
    {
        const string where = """
             WHERE (@org::uuid IS NULL OR b.organization_id_external = @org)
               AND (cardinality(@bookingIds) = 0 OR b.id = ANY(@bookingIds))
               AND (@status = '' OR b.status = @status)
               AND (@createdFrom IS NULL OR b.created_at >= @createdFrom)
               AND (@createdBefore IS NULL OR b.created_at < @createdBefore)
               AND (@operatorStatus = '' OR @operatorStatus = CASE
                   WHEN b.status = 'CANCELLED' THEN 'cancelled'
                   WHEN b.status IN ('CONFIRMED', 'PAID', 'COMPLETED', 'CHECKED_IN') THEN 'confirmed'
                   ELSE 'pending' END)
               AND (@operatorPayment = '' OR @operatorPayment = CASE
                   WHEN b.status IN ('PAID', 'COMPLETED', 'CHECKED_IN')
                        OR (b.status = 'CONFIRMED' AND b.payment_channel <> 'PAY_LATER') THEN 'paid'
                   ELSE 'unpaid' END)
               AND (@search = '' OR b.organization_id_external = ANY(@matchingOrgs)
                    OR strpos(lower(concat_ws(' ', b.booking_code, b.contact_name, b.contact_phone, b.id)), lower(@search)) > 0)
            """;
        await using var connection = await OpenAsync(cancellationToken);
        await using var count = new NpgsqlCommand("SELECT COUNT(*) FROM bookings b" + where, connection);
        await using var select = new NpgsqlCommand(BookingSelect + where
            + " ORDER BY b.created_at DESC, b.id DESC OFFSET @offset LIMIT @limit", connection);
        foreach (var query in new[] { count, select })
        {
            query.Parameters.AddWithValue("org", (object?)filters.OrganizationId ?? DBNull.Value);
            query.Parameters.AddWithValue("status", filters.Status ?? "");
            query.Parameters.AddWithValue("search", filters.Search ?? "");
            query.Parameters.AddWithValue("matchingOrgs", filters.MatchingOrganizations);
            query.Parameters.AddWithValue("bookingIds", filters.BookingIds ?? Array.Empty<Guid>());
            query.Parameters.AddWithValue("createdFrom", NpgsqlTypes.NpgsqlDbType.TimestampTz, (object?)filters.CreatedFrom ?? DBNull.Value);
            query.Parameters.AddWithValue("createdBefore", NpgsqlTypes.NpgsqlDbType.TimestampTz, (object?)filters.CreatedBefore ?? DBNull.Value);
            query.Parameters.AddWithValue("operatorStatus", filters.OperatorStatus ?? "");
            query.Parameters.AddWithValue("operatorPayment", filters.OperatorPayment ?? "");
        }
        var total = Convert.ToInt64(await count.ExecuteScalarAsync(cancellationToken));
        select.Parameters.AddWithValue("offset", (long)page * size);
        select.Parameters.AddWithValue("limit", size);
        return (await ReadBookings(select, cancellationToken), total);
    }

    public async Task<bool> ApplyPaidAsync(Guid bookingId, IReadOnlyList<TicketRecord> tickets, CancellationToken cancellationToken, Guid correlationId = default)
    {
        _ = tickets;
        await using var connection = await OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        await using (var update = new NpgsqlCommand("""
            UPDATE bookings
            SET status = CASE WHEN payment_channel = 'PREPAID' THEN 'PAID' ELSE status END,
                paid_at = CASE WHEN payment_channel = 'PREPAID' THEN NOW() ELSE paid_at END,
                updated_at = NOW(), row_version = row_version + 1
            WHERE id = @id AND (
              (payment_channel = 'PREPAID' AND status = 'PENDING_PAYMENT' AND expires_at > NOW())
              OR (payment_channel = 'PAY_LATER' AND status = 'CONFIRMED'
                AND NOT EXISTS (SELECT 1 FROM tickets WHERE booking_id = @id)))
              AND NOT EXISTS (SELECT 1 FROM booking_items i JOIN trip_seats s ON s.id = i.trip_seat_id
                WHERE i.booking_id = @id AND (s.status <> 'BOOKED' OR s.active_booking_item_id IS DISTINCT FROM i.id));
            """, connection, tx))
        {
            update.Parameters.AddWithValue("id", bookingId);
            if (await update.ExecuteNonQueryAsync(cancellationToken) == 0) return false;
        }

        await using (var select = new NpgsqlCommand("""
            SELECT i.id, i.booking_id, i.seat_code, p.full_name, b.trip_id, b.customer_id_external, b.payment_channel
            FROM booking_items i
            JOIN bookings b ON b.id = i.booking_id
            JOIN passengers p ON p.booking_item_id = i.id
            WHERE i.booking_id = @id
              AND NOT EXISTS (SELECT 1 FROM tickets t WHERE t.booking_item_id = i.id);
            """, connection, tx))
        {
            select.Parameters.AddWithValue("id", bookingId);
            await using var reader = await select.ExecuteReaderAsync(cancellationToken);
            var rows = new List<(Guid ItemId, Guid BookingId, string Seat, string Name, Guid TripId, Guid Customer, string Channel)>();
            while (await reader.ReadAsync(cancellationToken))
            {
                rows.Add((reader.GetGuid(0), reader.GetGuid(1), reader.GetString(2), reader.GetString(3), reader.GetGuid(4), reader.GetGuid(5), reader.GetString(6)));
            }

            await reader.CloseAsync();
            foreach (var row in rows)
            {
                var token = Convert.ToHexString(ids.NewUuidV7().ToByteArray());
                await using var insert = new NpgsqlCommand("""
                    INSERT INTO tickets (
                      id, booking_id, booking_item_id, public_code, qr_token_hash, payment_channel, status, issued_at)
                    VALUES (@id, @booking, @item, @code, @hash, @channel, 'ISSUED', NOW());
                    """, connection, tx);
                var ticketId = ids.NewUuidV7();
                insert.Parameters.AddWithValue("id", ticketId);
                insert.Parameters.AddWithValue("booking", row.BookingId);
                insert.Parameters.AddWithValue("item", row.ItemId);
                insert.Parameters.AddWithValue("code", "TK" + ticketId.ToString("N")[^12..].ToUpperInvariant());
                insert.Parameters.AddWithValue("hash", token);
                insert.Parameters.AddWithValue("channel", row.Channel);
                await insert.ExecuteNonQueryAsync(cancellationToken);
            }
        }

        foreach (var type in new[] { "BookingPaid", "TicketIssued" })
        {
            await using var outbox = new NpgsqlCommand("""
                INSERT INTO outbox_messages (id, message_type, schema_version, aggregate_id, payload, correlation_id, occurred_at, attempt_count)
                SELECT @event, @type, 1, b.id,
                    jsonb_build_object('eventId', @event, 'eventType', @type, 'version', 1, 'occurredAt', NOW(),
                      'producer', 'booking', 'correlationId', @correlation, 'aggregateId', b.id, 'tenantId', b.organization_id_external,
                      'payload', jsonb_build_object('bookingId', b.id, 'bookingCode', b.booking_code,
                        'organizationId', b.organization_id_external, 'customerId', b.customer_id_external, 'tripId', b.trip_id,
                        'status', b.status, 'paymentChannel', b.payment_channel, 'currency', b.currency,
                        'seatCount', (SELECT COUNT(*) FROM booking_items WHERE booking_id = b.id),
                        'grossAmount', b.total_amount, 'netAmount', b.total_amount, 'cancellationFee', 0, 'refundedAmount', 0,
                        'bookedAt', b.created_at, 'expiresAt', b.expires_at, 'routeName', '',
                        'departureAt', (SELECT departure_at FROM trip_snapshots WHERE trip_id = b.trip_id))), @correlation, NOW(), 0
                FROM bookings b WHERE b.id = @booking AND (@type <> 'BookingPaid' OR b.payment_channel = 'PREPAID');
                """, connection, tx);
            outbox.Parameters.AddWithValue("event", ids.NewUuidV7());
            outbox.Parameters.AddWithValue("type", type);
            outbox.Parameters.AddWithValue("correlation", correlationId);
            outbox.Parameters.AddWithValue("booking", bookingId);
            await outbox.ExecuteNonQueryAsync(cancellationToken);
        }
        await using (var mail = new NpgsqlCommand("""
            INSERT INTO email_outbox(job_key,source_id,kind,due_at)
            SELECT 'issued:'||b.id,b.id,'issued',now() FROM bookings b WHERE b.id=@id
            UNION ALL
            SELECT 'reminder:'||b.id,b.id,'reminder',s.departure_at - interval '2 hours'
            FROM bookings b JOIN trip_snapshots s ON s.trip_id=b.trip_id
            WHERE b.id=@id AND s.departure_at > now()+interval '2 hours'
            ON CONFLICT DO NOTHING
            """, connection, tx))
        {
            mail.Parameters.AddWithValue("id", bookingId);
            await mail.ExecuteNonQueryAsync(cancellationToken);
        }
        await tx.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<CancellationPreviewRecord> InsertPreviewAsync(CancellationPreviewRecord preview, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            INSERT INTO cancellation_previews (
              id, booking_id, requested_by_external, booking_item_ids, policy_version, eligible_amount, fee_rate,
              fee_amount, refund_amount, expires_at, created_at)
            VALUES (@id, @booking, @by, @items, @policy, @eligible, @rate, @fee, @refund, @expires, NOW());
            """, connection);
        command.Parameters.AddWithValue("id", preview.Id);
        command.Parameters.AddWithValue("booking", preview.BookingId);
        command.Parameters.AddWithValue("by", preview.RequestedBy);
        command.Parameters.AddWithValue("items", preview.BookingItemIds.ToArray());
        command.Parameters.AddWithValue("policy", preview.PolicyVersion);
        command.Parameters.AddWithValue("eligible", preview.Eligible);
        command.Parameters.AddWithValue("rate", preview.FeeRate);
        command.Parameters.AddWithValue("fee", preview.Fee);
        command.Parameters.AddWithValue("refund", preview.Refund);
        command.Parameters.AddWithValue("expires", preview.ExpiresAt.UtcDateTime);
        await command.ExecuteNonQueryAsync(cancellationToken);
        return preview;
    }

    public async Task<CancellationPreviewRecord?> GetPreviewAsync(Guid previewId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT id, booking_id, requested_by_external, booking_item_ids, policy_version, eligible_amount, fee_rate,
                   fee_amount, refund_amount, expires_at, consumed_at
            FROM cancellation_previews WHERE id = @id;
            """, connection);
        command.Parameters.AddWithValue("id", previewId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
        {
            return null;
        }

        return new CancellationPreviewRecord(
            reader.GetGuid(0),
            reader.GetGuid(1),
            reader.GetGuid(2),
            (Guid[])reader.GetValue(3),
            (Guid[])reader.GetValue(3),
            reader.GetString(4),
            reader.GetInt64(5),
            reader.GetDecimal(6),
            reader.GetInt64(7),
            reader.GetInt64(8),
            new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(9), DateTimeKind.Utc)),
            reader.IsDBNull(10) ? null : new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(10), DateTimeKind.Utc)));
    }

    public async Task<bool> CancelAsync(BookingRecord booking, CancellationPreviewRecord preview, Guid? refundRequestId,
        string reason, Guid correlationId, CancellationToken cancellationToken)
    {
        await using var db = await OpenAsync(cancellationToken);
        await using var tx = await db.BeginTransactionAsync(cancellationToken);
        await using (var guard = new NpgsqlCommand("""
            SELECT id FROM bookings WHERE id=@id AND row_version=@version AND status IN ('PAID','CONFIRMED') FOR UPDATE
            """, db, tx))
        {
            guard.Parameters.AddWithValue("id", booking.Id);
            guard.Parameters.AddWithValue("version", booking.RowVersion);
            if (await guard.ExecuteScalarAsync(cancellationToken) is null) return false;
        }

        // Only seats actually cancelled by this operation may return to inventory.
        await using (var cancel = new NpgsqlCommand("""
            WITH consumed AS (
                UPDATE cancellation_previews SET consumed_at=now()
                WHERE id=@preview AND booking_id=@booking AND consumed_at IS NULL AND expires_at>clock_timestamp()
                RETURNING booking_item_ids
            ), cancelled AS (
                UPDATE tickets t SET status='CANCELLED', cancelled_at=now(), refund_request_id=@request,
                    row_version=t.row_version+1
                FROM consumed p WHERE t.booking_id=@booking AND t.status='ISSUED'
                  AND t.booking_item_id=ANY(p.booking_item_ids)
                RETURNING t.id,t.booking_item_id
            ), released AS (
                UPDATE trip_seats s SET status='AVAILABLE', active_booking_item_id=NULL,
                    updated_at=now(), row_version=s.row_version+1
                FROM cancelled c JOIN booking_items i ON i.id=c.booking_item_id
                WHERE s.id=i.trip_seat_id AND s.status='BOOKED' AND s.active_booking_item_id=i.id
                RETURNING s.id
            ), mail AS (
                INSERT INTO email_outbox(job_key,source_id,kind,fee,refund,ticket_ids)
                SELECT 'cancel:'||@preview,@booking,'cancel',@fee,@refund,array_agg(id)
                FROM cancelled HAVING count(*)>0
            )
            SELECT count(*) FROM released
            """, db, tx))
        {
            cancel.Parameters.AddWithValue("booking", booking.Id);
            cancel.Parameters.AddWithValue("preview", preview.Id);
            cancel.Parameters.AddWithValue("fee", preview.Fee);
            cancel.Parameters.AddWithValue("refund", preview.Refund);
            cancel.Parameters.AddWithValue("request", NpgsqlTypes.NpgsqlDbType.Uuid, (object?)refundRequestId ?? DBNull.Value);
            if (Convert.ToInt64(await cancel.ExecuteScalarAsync(cancellationToken)) != preview.BookingItemIds.Count)
                return false; // Dispose rolls back the entire selection, including any other seats and mail.
        }

        await using var update = new NpgsqlCommand("""
            WITH remaining AS (
                SELECT EXISTS (SELECT 1 FROM tickets WHERE booking_id=@id AND status IN ('ISSUED','CHECKED_IN','USED')) AS active
            )
            UPDATE bookings b SET status=CASE WHEN @refund>0 THEN 'REFUND_PENDING'
                    WHEN active THEN b.status ELSE 'CANCELLED' END,
                cancelled_at=CASE WHEN @refund>0 OR NOT active THEN now() END,
                cancellation_fee=coalesce(cancellation_fee,0)+@fee, refund_amount=coalesce(refund_amount,0)+@refund,
                updated_at=now(), row_version=row_version+1
            FROM remaining WHERE b.id=@id RETURNING active
            """, db, tx);
        update.Parameters.AddWithValue("id", booking.Id);
        update.Parameters.AddWithValue("fee", preview.Fee);
        update.Parameters.AddWithValue("refund", preview.Refund);
        var hasTickets = (bool)(await update.ExecuteScalarAsync(cancellationToken))!;
        if (!hasTickets)
            await OutboxWriter.InsertAsync(db, tx,
                BookingEvents.Cancellation(booking, reason, ids.NewUuidV7(), correlationId), cancellationToken);
        if (refundRequestId is Guid requestId)
        {
            var payload = JsonSerializer.SerializeToElement(new
            {
                bookingId = booking.Id, paymentId = Guid.Empty, amount = preview.Refund,
                currency = booking.Currency, reason = "CUSTOMER_CANCELLATION"
            });
            await OutboxWriter.InsertAsync(db, tx, new EventMessage(requestId, "RefundRequested", 1,
                DateTimeOffset.UtcNow, "booking", correlationId, booking.Id, payload), cancellationToken);
        }
        await tx.CommitAsync(cancellationToken);
        return true;
    }

    public async Task CompleteCancellationRefundAsync(Guid bookingId, Guid requestEventId, long amount, string currency, CancellationToken cancellationToken)
    {
        await using var db = await OpenAsync(cancellationToken);
        await using var tx = await db.BeginTransactionAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT id FROM bookings WHERE id=@booking FOR UPDATE;
            UPDATE tickets t SET status='REFUNDED', refunded_at=now(), row_version=t.row_version+1
            FROM bookings b, outbox_messages o
            WHERE b.id=@booking AND b.status='REFUND_PENDING' AND b.currency=@currency
              AND o.id=@request AND o.aggregate_id=b.id AND o.message_type='RefundRequested'
              AND o.payload #>> '{payload,amount}' = @amount::text
              AND t.booking_id=b.id AND t.refund_request_id=o.id AND t.status='CANCELLED'
              AND t.cancelled_at>=b.cancelled_at;
            """, db, tx);
        command.Parameters.AddWithValue("booking", bookingId);
        command.Parameters.AddWithValue("amount", amount);
        command.Parameters.AddWithValue("currency", currency);
        command.Parameters.AddWithValue("request", requestEventId);
        if (await command.ExecuteNonQueryAsync(cancellationToken) <= 0) return;

        // cancelled_at is the start of the current refund cycle. A trip cancellation may add a second request.
        await using var finish = new NpgsqlCommand("""
            WITH remaining AS (
                SELECT EXISTS (SELECT 1 FROM tickets WHERE booking_id=@booking AND status IN ('ISSUED','CHECKED_IN','USED')) AS active
            )
            UPDATE bookings b SET status=CASE WHEN active THEN 'PAID' ELSE 'REFUNDED' END,
                cancelled_at=CASE WHEN NOT active THEN b.cancelled_at END,
                refunded_at=CASE WHEN NOT active THEN now() END, updated_at=now(), row_version=row_version+1
            FROM remaining WHERE b.id=@booking AND b.status='REFUND_PENDING'
              AND NOT EXISTS (SELECT 1 FROM tickets t WHERE t.booking_id=b.id AND t.status='CANCELLED'
                    AND t.refund_request_id IS NOT NULL AND t.cancelled_at>=b.cancelled_at)
            """, db, tx);
        finish.Parameters.AddWithValue("booking", bookingId);
        await finish.ExecuteNonQueryAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
    }

    public Task<IReadOnlyList<TicketRecord>> ListTicketsForBookingAsync(Guid bookingId, CancellationToken cancellationToken) =>
        QueryTickets(" WHERE b.id = @id ORDER BY i.seat_code", bookingId, 0, 100, cancellationToken);

    private const string UpcomingTicket = "(t.status IN ('ISSUED','CHECKED_IN') AND COALESCE(ts.arrival_at >= NOW(), TRUE))";

    public Task<IReadOnlyList<TicketRecord>> ListTicketsForCustomerAsync(Guid customerId, int page, int size, string scope, CancellationToken cancellationToken)
    {
        var filter = scope switch
        {
            "upcoming" => " AND " + UpcomingTicket,
            "past" => " AND NOT " + UpcomingTicket,
            _ => ""
        };
        return QueryTickets(" LEFT JOIN trip_snapshots ts ON ts.trip_id = b.trip_id WHERE b.customer_id_external = @id" +
            filter + " ORDER BY t.issued_at DESC, t.booking_id, t.id OFFSET @offset LIMIT @limit", customerId, page, size, cancellationToken);
    }

    public async Task<(long Total, long Upcoming)> CountTicketsForCustomerAsync(Guid customerId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand($"""
            SELECT COUNT(*), COUNT(*) FILTER (WHERE {UpcomingTicket})
            FROM tickets t JOIN bookings b ON b.id = t.booking_id
            LEFT JOIN trip_snapshots ts ON ts.trip_id = b.trip_id
            WHERE b.customer_id_external = @id
            """, connection);
        command.Parameters.AddWithValue("id", customerId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        await reader.ReadAsync(cancellationToken);
        return (reader.GetInt64(0), reader.GetInt64(1));
    }

    public async Task<TicketRecord?> GetTicketAsync(Guid ticketId, CancellationToken cancellationToken)
    {
        var items = await QueryTickets(" WHERE t.id = @id", ticketId, 0, 1, cancellationToken);
        return items.Count == 0 ? null : items[0];
    }

    public async Task<TicketRecord?> GetTicketByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        var items = await QueryTickets(" WHERE t.qr_token_hash = @hash", Guid.Empty, 0, 1, cancellationToken, tokenHash);
        return items.Count == 0 ? null : items[0];
    }

    public async Task<TicketRecord?> GetTicketByPublicCodeAsync(string publicCode, CancellationToken cancellationToken)
    {
        var items = await QueryTickets(" WHERE upper(t.public_code) = upper(@code)", Guid.Empty, 0, 1, cancellationToken, code: publicCode);
        return items.Count == 0 ? null : items[0];
    }

    public async Task<bool> CheckInAsync(Guid ticketId, Guid actorId, long version, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            UPDATE tickets
            SET status = 'CHECKED_IN', checked_in_at = NOW(), checked_in_by_external = @actor, row_version = row_version + 1
            WHERE id = @id AND status = 'ISSUED' AND row_version = @version;
            """, connection);
        command.Parameters.AddWithValue("id", ticketId);
        command.Parameters.AddWithValue("actor", actorId);
        command.Parameters.AddWithValue("version", version);
        return await command.ExecuteNonQueryAsync(cancellationToken) == 1;
    }

    public async Task<ManifestDto> GetManifestAsync(Guid tripId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT t.id, p.full_name, i.seat_code,
              COALESCE(stops.pickup, CASE WHEN p.pickup_stop_id_external = s.origin_stop_id_external
                THEN 'Đầu tuyến' ELSE 'Chưa rõ điểm đón' END),
              t.status, t.public_code, t.payment_channel, COALESCE(NULLIF(p.phone, ''), b.contact_phone),
              COALESCE(stops.dropoff, CASE WHEN p.dropoff_stop_id_external = s.destination_stop_id_external
                THEN 'Cuối tuyến' ELSE 'Chưa rõ điểm trả' END)
            FROM tickets t
            JOIN booking_items i ON i.id = t.booking_item_id
            JOIN passengers p ON p.booking_item_id = i.id
            JOIN bookings b ON b.id = t.booking_id
            JOIN trip_snapshots s ON s.trip_id = b.trip_id
            CROSS JOIN LATERAL (
              SELECT max(name) FILTER (WHERE id = p.pickup_stop_id_external::text) AS pickup,
                     max(name) FILTER (WHERE id = p.dropoff_stop_id_external::text) AS dropoff
              FROM (
                SELECT lower(COALESCE(stop->>'StopId', stop->>'stopId')) AS id,
                       COALESCE(NULLIF(stop->>'StopName', ''), NULLIF(stop->>'stopName', ''),
                                NULLIF(stop->>'Address', ''), NULLIF(stop->>'address', '')) AS name
                FROM jsonb_array_elements(CASE
                  WHEN jsonb_typeof(s.route_snapshot->'Stops') = 'array' THEN s.route_snapshot->'Stops'
                  WHEN jsonb_typeof(s.route_snapshot->'stops') = 'array' THEN s.route_snapshot->'stops'
                  ELSE '[]'::jsonb END) AS stop
              ) route_stops
            ) stops
            WHERE b.trip_id = @trip AND t.status NOT IN ('CANCELLED', 'REFUNDED')
            ORDER BY i.seat_code;
            """, connection);
        command.Parameters.AddWithValue("trip", tripId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var passengers = new List<ManifestPassengerDto>();
        while (await reader.ReadAsync(cancellationToken))
        {
            passengers.Add(new ManifestPassengerDto(reader.GetGuid(0), reader.GetString(1), reader.GetString(2),
                reader.GetString(3), reader.GetString(4), reader.GetString(5), reader.GetString(6), reader.GetString(7), reader.GetString(8)));
        }

        return new ManifestDto(tripId, DateTimeOffset.UtcNow, passengers);
    }

    public async Task<IReadOnlyList<ManifestCount>> GetManifestCountsAsync(Guid organizationId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT b.trip_id, count(*)::int, count(*) FILTER (WHERE t.status IN ('CHECKED_IN','USED'))::int
            FROM bookings b
            JOIN trip_snapshots s ON s.trip_id = b.trip_id AND s.organization_id_external = @org
            JOIN tickets t ON t.booking_id = b.id
            JOIN passengers p ON p.booking_item_id = t.booking_item_id
            WHERE b.organization_id_external = @org AND t.status NOT IN ('CANCELLED', 'REFUNDED')
            GROUP BY b.trip_id;
            """, connection);
        command.Parameters.AddWithValue("org", organizationId);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var counts = new List<ManifestCount>();
        while (await reader.ReadAsync(cancellationToken))
            counts.Add(new ManifestCount(reader.GetGuid(0), reader.GetInt32(1), reader.GetInt32(2)));
        return counts;
    }

    public async Task<IReadOnlyList<CancelledSeat>> GetCancelledSeatsAsync(
        Guid organizationId, Guid[] bookings, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT b.id, i.seat_code FROM bookings b
            JOIN tickets t ON t.booking_id = b.id
            JOIN booking_items i ON i.id = t.booking_item_id
            WHERE b.organization_id_external = @org AND b.id = ANY(@bookings)
              AND t.status IN ('CANCELLED', 'REFUNDED')
            ORDER BY b.id, t.issued_at DESC, t.id;
            """, connection);
        command.Parameters.AddWithValue("org", organizationId);
        command.Parameters.AddWithValue("bookings", bookings);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var seats = new List<CancelledSeat>();
        while (await reader.ReadAsync(cancellationToken))
            seats.Add(new CancelledSeat(reader.GetGuid(0), reader.GetString(1)));
        return seats;
    }

    private const string BookingSelect = """
        SELECT b.id, b.booking_code, b.seat_hold_id, b.trip_id, b.organization_id_external, b.customer_id_external,
               b.contact_name, b.contact_email, b.contact_phone, b.payment_channel, b.status, b.subtotal_amount,
               b.discount_amount, b.service_fee_amount, b.total_amount, b.currency, b.expires_at, b.row_version, b.created_at, b.coupon_code
        FROM bookings b
        """;

    private async Task<IReadOnlyList<InventorySeat>> ListSeatsByIds(IReadOnlyList<Guid> ids, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT id, trip_id, source_seat_id_external, seat_code, seat_type, deck, row_no, column_no, price, status, row_version
            FROM trip_seats WHERE id = ANY(@ids);
            """, connection);
        command.Parameters.AddWithValue("ids", ids.ToArray());
        return await ReadSeats(command, cancellationToken);
    }

    private async Task<IReadOnlyList<InventorySeat>> QuerySeats(string sql, Guid tripId, CancellationToken cancellationToken)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("trip", tripId);
        return await ReadSeats(command, cancellationToken);
    }

    private static async Task<IReadOnlyList<InventorySeat>> ReadSeats(NpgsqlCommand command, CancellationToken cancellationToken)
    {
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var seats = new List<InventorySeat>();
        while (await reader.ReadAsync(cancellationToken))
        {
            seats.Add(new InventorySeat(
                reader.GetGuid(0),
                reader.GetGuid(1),
                reader.GetGuid(2),
                reader.GetString(3),
                reader.GetString(4),
                reader.GetInt16(5),
                reader.GetInt16(6),
                reader.GetInt16(7),
                reader.GetInt64(8),
                reader.GetString(9),
                reader.GetInt64(10)));
        }

        return seats;
    }

    private async Task<IReadOnlyList<BookingRecord>> QueryBookings(string sql, Guid id, int page, int size, CancellationToken cancellationToken, Guid? org = null)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("id", id);
        command.Parameters.AddWithValue("offset", page * Math.Max(size, 1));
        command.Parameters.AddWithValue("limit", size <= 0 ? 20 : size);
        command.Parameters.AddWithValue("org", (object?)org ?? DBNull.Value);
        return await ReadBookings(command, cancellationToken);
    }

    private async Task<IReadOnlyList<BookingRecord>> ReadBookings(NpgsqlCommand command, CancellationToken cancellationToken)
    {
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var bookings = new List<BookingRecord>();
        while (await reader.ReadAsync(cancellationToken))
        {
            bookings.Add(new BookingRecord(
                reader.GetGuid(0),
                reader.GetString(1),
                reader.GetGuid(2),
                reader.GetGuid(3),
                reader.GetGuid(4),
                reader.GetGuid(5),
                reader.GetString(6),
                reader.GetString(7),
                reader.GetString(8),
                reader.GetString(9),
                reader.GetString(10),
                reader.GetInt64(11),
                reader.GetInt64(12),
                reader.GetInt64(13),
                reader.GetInt64(14),
                reader.GetString(15),
                new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(16), DateTimeKind.Utc)),
                reader.GetInt64(17),
                [], new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(18), DateTimeKind.Utc)), reader.IsDBNull(19) ? null : reader.GetString(19)));
        }

        await reader.CloseAsync();
        if (bookings.Count == 0) return bookings;
        var passengers = await LoadPassengers(command.Connection!, bookings.Select(booking => booking.Id).ToArray(), cancellationToken);
        for (var i = 0; i < bookings.Count; i++)
        {
            var details = passengers[bookings[i].Id];
            bookings[i] = bookings[i] with
            {
                Items = details.Select(item => item.Passenger).ToArray(),
                SeatCodes = details.Select(item => item.SeatCode).ToArray()
            };
        }

        return bookings;
    }

    private static async Task<ILookup<Guid, (PassengerInput Passenger, string SeatCode)>> LoadPassengers(
        NpgsqlConnection connection, Guid[] bookingIds, CancellationToken cancellationToken)
    {
        await using var command = new NpgsqlCommand("""
            SELECT i.trip_seat_id, p.full_name, p.document_type, p.pickup_stop_id_external, p.dropoff_stop_id_external, i.booking_id, i.seat_code
            FROM booking_items i JOIN passengers p ON p.booking_item_id = i.id WHERE i.booking_id = ANY(@ids);
            """, connection);
        command.Parameters.AddWithValue("ids", bookingIds);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var items = new List<(Guid BookingId, (PassengerInput Passenger, string SeatCode) Detail)>();
        while (await reader.ReadAsync(cancellationToken))
        {
            items.Add((reader.GetGuid(5), (new PassengerInput(
                reader.GetGuid(0),
                reader.GetString(1),
                reader.IsDBNull(2) ? null : reader.GetString(2),
                null,
                reader.GetGuid(3),
                reader.GetGuid(4)), reader.GetString(6))));
        }

        return items.ToLookup(item => item.BookingId, item => item.Detail);
    }

    private async Task<IReadOnlyList<TicketRecord>> QueryTickets(string where, Guid id, int page, int size, CancellationToken cancellationToken, string? hash = null, string? code = null)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand("""
            SELECT t.id, t.booking_id, t.booking_item_id, b.trip_id, b.customer_id_external, t.public_code, t.qr_token_hash,
                   t.payment_channel, t.status, p.full_name, i.seat_code, i.line_total, t.issued_at, t.checked_in_at, t.row_version,
                   b.booking_code, i.trip_seat_id, p.pickup_stop_id_external, p.dropoff_stop_id_external, b.status, t.refund_request_id
            FROM tickets t
            JOIN bookings b ON b.id = t.booking_id
            JOIN booking_items i ON i.id = t.booking_item_id
            JOIN passengers p ON p.booking_item_id = i.id
            """ + where, connection);
        command.Parameters.AddWithValue("id", id);
        command.Parameters.AddWithValue("offset", page * Math.Max(size, 1));
        command.Parameters.AddWithValue("limit", size <= 0 ? 20 : size);
        command.Parameters.AddWithValue("hash", (object?)hash ?? DBNull.Value);
        command.Parameters.AddWithValue("code", (object?)code ?? DBNull.Value);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var items = new List<TicketRecord>();
        while (await reader.ReadAsync(cancellationToken))
        {
            items.Add(new TicketRecord(
                reader.GetGuid(0),
                reader.GetGuid(1),
                reader.GetGuid(2),
                reader.GetGuid(3),
                reader.GetGuid(4),
                reader.GetString(5),
                reader.GetString(6),
                null,
                reader.GetString(7),
                reader.GetString(8),
                reader.GetString(9),
                reader.GetString(10),
                reader.GetInt64(11),
                new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(12), DateTimeKind.Utc)),
                reader.IsDBNull(13) ? null : new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(13), DateTimeKind.Utc)),
                reader.GetInt64(14))
            {
                Journey = new TicketJourney(reader.GetString(15), reader.GetGuid(16), reader.GetGuid(17), reader.GetGuid(18), reader.GetString(19)),
                RefundRequestId = reader.IsDBNull(20) ? null : reader.GetGuid(20)
            });
        }

        return items;
    }

    private async Task<long> CountAsync(string sql, Guid id, CancellationToken cancellationToken, Guid? org = null)
    {
        await using var connection = await OpenAsync(cancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("id", id);
        command.Parameters.AddWithValue("org", (object?)org ?? DBNull.Value);
        return Convert.ToInt64(await command.ExecuteScalarAsync(cancellationToken));
    }

    private async Task<NpgsqlConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var connection = new NpgsqlConnection(options.ConnectionString);
        await connection.OpenAsync(cancellationToken);
        return connection;
    }

    private static string AddDriverAssignment(string? farePolicySnapshot, Guid? driverUserId)
    {
        var root = JsonNode.Parse(string.IsNullOrWhiteSpace(farePolicySnapshot) ? "{}" : farePolicySnapshot) as JsonObject
            ?? new JsonObject();
        if (driverUserId is not null)
        {
            root["driverUserId"] = driverUserId.Value.ToString();
        }

        return root.ToJsonString();
    }
}
