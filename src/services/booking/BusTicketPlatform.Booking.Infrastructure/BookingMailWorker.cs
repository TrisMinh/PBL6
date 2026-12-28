using System.Globalization;
using BusTicketPlatform.Booking.Application;
using BusTicketPlatform.BuildingBlocks.Messaging;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace BusTicketPlatform.Booking.Infrastructure;

public sealed class BookingMailWorker(BookingDatabaseOptions options, TicketQrOptions qr, IConfiguration configuration,
    ILogger<BookingMailWorker> log) : MailWorker(options.ConnectionString, configuration, log)
{
    private static string Local(DateTime utc) => utc.AddHours(7).ToString("HH:mm · dd/MM/yyyy", CultureInfo.InvariantCulture);

    protected override async Task<TransactionalMail?> ComposeAsync(MailJob job, NpgsqlConnection db, CancellationToken ct)
    {
        await using var cmd = new NpgsqlCommand("""
            SELECT b.contact_email,b.booking_code,b.status,b.total_amount,b.currency,b.expires_at,b.paid_at,
                   s.departure_at,s.status,coalesce(s.route_snapshot->>'Name',s.route_snapshot->>'name',''),
                   b.subtotal_amount,b.discount_amount,b.service_fee_amount
            FROM bookings b JOIN trip_snapshots s ON b.trip_id=s.trip_id WHERE b.id=@id;
            SELECT t.id,t.public_code,i.seat_code,p.full_name,t.status,
                   (SELECT string_agg(stop->>'StopName', ' - ' ORDER BY (stop->>'Sequence')::int)
                    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s.route_snapshot->'Stops')='array'
                        THEN s.route_snapshot->'Stops' ELSE '[]'::jsonb END) stop
                    WHERE stop->>'StopId' IN (p.pickup_stop_id_external::text,p.dropoff_stop_id_external::text))
            FROM tickets t JOIN booking_items i ON i.id=t.booking_item_id
              JOIN passengers p ON p.booking_item_id=i.id JOIN bookings b ON b.id=t.booking_id
              JOIN trip_snapshots s ON s.trip_id=b.trip_id
            WHERE t.booking_id=@id ORDER BY i.seat_code
            """, db);
        cmd.Parameters.AddWithValue("id", job.Source);
        await using var r = await cmd.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct)) return null;
        var email = r.GetString(0);
        var code = r.GetString(1);
        var status = r.GetString(2);
        var currency = r.GetString(4);
        string Money(long amount) => amount.ToString("N0", CultureInfo.GetCultureInfo("vi-VN")) + " " + currency;
        var total = Money(r.GetInt64(3));
        var expiry = r.GetDateTime(5);
        DateTime? paid = r.IsDBNull(6) ? null : r.GetDateTime(6);
        var departure = r.GetDateTime(7);
        var active = departure > DateTime.UtcNow && r.GetString(8) is "SCHEDULED" or "BOARDING";
        var route = r.GetString(9);
        List<(string, string)> rows = [("Mã đơn", code)];
        if (!string.IsNullOrWhiteSpace(route)) rows.Add(("Tuyến xe", route));
        rows.Add(("Khởi hành", Local(departure)));
        var subtotal = Money(r.GetInt64(10));
        var discount = Money(r.GetInt64(11));
        var fee = Money(r.GetInt64(12));
        switch (job.Kind)
        {
            case "pending":
                if (!active || status != "PENDING_PAYMENT" || expiry <= DateTime.UtcNow) return null;
                return new(email, "Đơn đặt vé đang chờ thanh toán", "BLUE đang giữ chỗ cho bạn.",
                    [.. rows, ("Cần thanh toán", total), ("Thanh toán trước", Local(expiry))],
                    "Mở đơn trên BLUE để thanh toán trước thời hạn. Đây chưa phải vé lên xe.");
            case "trip":
                return new(email, "Nhà xe đã hủy chuyến", "BLUE xin lỗi vì thay đổi này. Bạn không cần đến điểm đón.",
                    [.. rows, ("Phí hủy", Money(0)), ("Số tiền cần hoàn", Money(job.Refund))],
                    job.Refund > 0 ? "Khoản hoàn đang chờ xử lý." : "Bạn có thể tìm chuyến khác trên BLUE.");
            case "refund":
                return new(email, "Đã hoàn tiền cho đơn " + code, "BLUE đã hoàn tiền cho bạn.",
                    [.. rows, ("Đã hoàn", Money(job.Refund))],
                    "Nếu chưa thấy tiền trong tài khoản, hãy cung cấp mã đơn khi liên hệ hỗ trợ.");
        }
        await r.NextResultAsync(ct);
        var seats = new List<string>();
        var files = new List<(string, byte[])>();
        while (await r.ReadAsync(ct))
        {
            var id = r.GetGuid(0);
            if (job.Kind == "cancel" ? !job.Tickets.Contains(id) : r.GetString(4) != "ISSUED") continue;
            var ticket = r.GetString(1);
            seats.Add(r.GetString(2));
            if (job.Kind != "issued" || !active) continue;
            List<(string, string)> details = [.. rows, ("Hành khách", r.GetString(3)), ("Ghế", r.GetString(2)), ("Mã vé", ticket)];
            if (!r.IsDBNull(5)) details.Add(("Điểm đón / trả", r.GetString(5)));
            details.Add(("Thanh toán", paid.HasValue ? "Đã thanh toán" : "Trả sau"));
            files.Add(($"BLUE-{ticket}.pdf", BookingPdf.Create("Vé điện tử", details, TicketQr.Create(id, qr.SigningKey))));
        }
        if (seats.Count > 0) rows.Add(("Ghế", string.Join(", ", seats)));
        if (job.Kind == "cancel")
            return new(email, "Đã hủy vé theo yêu cầu", "Vé của các ghế đã hủy không còn dùng được để lên xe.",
                [.. rows, ("Phí hủy", Money(job.Fee)), ("Số tiền cần hoàn", Money(job.Refund))],
                job.Refund > 0 ? "BLUE sẽ thông báo sau khi hoàn tiền." : "Không có khoản tiền cần hoàn.");
        if (job.Kind == "reminder")
            return !active || seats.Count == 0 ? null :
                new(email, "Chuyến xe của bạn sắp khởi hành", "Bạn nhớ chuẩn bị vé điện tử trước khi lên xe.", rows,
                    "Hãy kiểm tra điểm đón trên vé và có mặt trước giờ khởi hành.");
        if (job.Kind != "issued" || (files.Count == 0 && !paid.HasValue)) return null;
        if (paid.HasValue)
        {
            files.Add(($"BLUE-Bien-lai-{code}.pdf", BookingPdf.Create("Biên lai thanh toán",
                [("Mã đơn",code), ("Thời gian thu",Local(paid.Value)), ("Tiền vé",subtotal),
                 ("Giảm giá",discount), ("Phí dịch vụ",fee), ("Đã thanh toán",total)])));
        }
        var mail = new TransactionalMail(email, paid.HasValue ? "Đã nhận thanh toán" : "Đã đặt vé trả sau",
            paid.HasValue ? "BLUE đã nhận tiền cho đơn của bạn. Biên lai được đính kèm trong thư." :
                "BLUE đã xác nhận chỗ của bạn. Bạn sẽ thanh toán cho nhà xe.",
            [.. rows, (paid.HasValue ? "Đã thanh toán" : "Cần thanh toán", total)],
            seats.Count > 0 && active ? "Mỗi vé nằm trong một tệp PDF. Hãy mở mã QR của từng vé khi lên xe." :
                "Mở BLUE để xem trạng thái mới nhất của đơn.");
        mail.Files.AddRange(files);
        return mail;
    }
}
