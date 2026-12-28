using BusTicketPlatform.Booking.Application;
using BusTicketPlatform.BuildingBlocks.Messaging;
using Microsoft.Extensions.DependencyInjection;

namespace BusTicketPlatform.Booking.Infrastructure;

public static class BookingEventHandlers
{
    public static async Task HandleTripAsync(IServiceProvider services, EventMessage message, CancellationToken cancellationToken)
    {
        var service = services.GetRequiredService<BookingService>();
        if (message.EventType == "TripUpdated")
        {
            var change = EventPayload.Deserialize<DriverChangedMessage>(message.Payload);
            if (change is not null && change.DriverUserId != Guid.Empty && change.Version > 0)
                await services.GetRequiredService<IBookingRepository>().ChangeDriverAsync(change, cancellationToken);
            return;
        }

        if (message.EventType == "TripPublished")
        {
            var body = EventPayload.Deserialize<TripPublishedMessage>(message.Payload);
            if (body is not null && body.TripId != Guid.Empty)
            {
                await service.ImportPublishedTripAsync(body, message.CorrelationId, cancellationToken);
            }

            return;
        }

        if (message.EventType == "TripStatusChanged")
        {
            var body = EventPayload.Deserialize<TripStatusChangedMessage>(message.Payload);
            if (body is not null)
            {
                await service.ApplyTripStatusAsync(body, cancellationToken);
            }

            return;
        }

        if (message.EventType == "TripCancelled" && EventPayload.TryGuid(message.Payload, "tripId", out var tripId))
        {
            await service.ApplyTripStatusAsync(new TripStatusChangedMessage(tripId, "CANCELLED"), cancellationToken);
        }
    }

    public static async Task HandlePaymentAsync(IServiceProvider services, EventMessage message, CancellationToken cancellationToken)
    {
        if (message.EventType == "RefundSucceeded")
        {
            var reference = EventPayload.String(message.Payload, "refundReference", "");
            if (!EventPayload.TryGuid(message.Payload, "bookingId", out var bookingIdForRefund) ||
                !EventPayload.TryGuid(message.Payload, "refundId", out var refundId) ||
                !message.Payload.TryGetProperty("amount", out var refundedAmount) ||
                !refundedAmount.TryGetInt64(out var amount) || amount <= 0) return;
            var currency = EventPayload.String(message.Payload, "currency", "");
            if (reference.StartsWith("EVENT-", StringComparison.Ordinal) &&
                Guid.TryParseExact(reference[6..], "N", out var requestId))
                await services.GetRequiredService<BookingService>().CompleteCancellationRefundAsync(
                    bookingIdForRefund, requestId, amount, currency, cancellationToken);

            // A late payment can also be refunded after its booking has expired.
            var options = services.GetRequiredService<BookingDatabaseOptions>();
            await using var db = new Npgsql.NpgsqlConnection(options.ConnectionString);
            await db.OpenAsync(cancellationToken);
            await using var mail = new Npgsql.NpgsqlCommand("""
                INSERT INTO email_outbox(job_key,source_id,kind,refund)
                SELECT 'refund:'||@refund,id,'refund',@amount FROM bookings
                WHERE id=@booking AND currency=@currency AND total_amount>=@amount
                ON CONFLICT DO NOTHING
                """, db);
            mail.Parameters.AddWithValue("refund", refundId);
            mail.Parameters.AddWithValue("booking", bookingIdForRefund);
            mail.Parameters.AddWithValue("amount", amount);
            mail.Parameters.AddWithValue("currency", currency);
            await mail.ExecuteNonQueryAsync(cancellationToken);
            return;
        }

        if (message.EventType != "PaymentSucceeded")
        {
            return;
        }

        var body = EventPayload.Deserialize<PaymentSucceededMessage>(message.Payload);
        if (body is null || body.BookingId == Guid.Empty)
        {
            if (!EventPayload.TryGuid(message.Payload, "bookingId", out var bookingId))
            {
                return;
            }

            EventPayload.TryGuid(message.Payload, "paymentId", out var paymentId);
            var amount = message.Payload.TryGetProperty("amount", out var amountEl) && amountEl.TryGetInt64(out var parsed) ? parsed : 0;
            body = new PaymentSucceededMessage(bookingId, paymentId, amount, EventPayload.String(message.Payload, "currency", "VND"));
        }

        await services.GetRequiredService<BookingService>().ApplyPaymentSucceededAsync(body, message.CorrelationId, cancellationToken);
    }
}
