using BusTicketPlatform.BuildingBlocks.Messaging;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace BusTicketPlatform.Notification.Infrastructure;

public sealed class NotificationMailWorker(NotificationDatabaseOptions options, IConfiguration configuration,
    ILogger<NotificationMailWorker> log) : MailWorker(options.ConnectionString, configuration, log)
{
    private readonly string inbox = configuration["CustomerRequests:Inbox"] ?? "singapodn99@gmail.com";

    protected override async Task<TransactionalMail?> ComposeAsync(MailJob job, NpgsqlConnection db, CancellationToken ct)
    {
        await using var cmd = new NpgsqlCommand("""
            SELECT coalesce(payload->>'email',''), reference, payload->>'operator', payload->>'contact',
                   payload->>'phone', payload->>'route', payload->>'message'
            FROM customer_requests WHERE id=@id AND kind=@kind
            """, db);
        cmd.Parameters.AddWithValue("id", job.Source);
        cmd.Parameters.AddWithValue("kind", job.Kind);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct) || reader.IsDBNull(0)) return null;
        var partner = job.Kind == "partner";
        if (job.Key.StartsWith("blue:", StringComparison.Ordinal))
        {
            string Field(int index) => reader.IsDBNull(index) || string.IsNullOrWhiteSpace(reader.GetString(index))
                ? "Không cung cấp" : reader.GetString(index);
            var reference = reader.GetString(1);
            return partner
                ? new TransactionalMail(inbox, $"Đăng ký mở bán · {reference}",
                    "Một nhà xe vừa đăng ký mở bán vé trên BLUE.",
                    [("Nhà xe", Field(2)), ("Người liên hệ", Field(3)), ("Số điện thoại", Field(4)),
                     ("Email", Field(0)), ("Tuyến dự kiến", Field(5))],
                    "Liên hệ với người đại diện để xác nhận thông tin đăng ký.")
                : new TransactionalMail(inbox, $"Yêu cầu hỗ trợ · {reference}",
                    "Khách hàng vừa gửi yêu cầu từ Trung tâm hỗ trợ.",
                    [("Email liên hệ", Field(0)), ("Nội dung", Field(6))],
                    "Phản hồi cho khách qua địa chỉ email liên hệ ở trên.");
        }

        return new(reader.GetString(0),
            partner ? "Đã nhận đăng ký hợp tác" : "BLUE đã nhận yêu cầu hỗ trợ",
            partner ? "Cảm ơn quý nhà xe đã quan tâm đến BLUE. Chúng tôi sẽ liên hệ với người đại diện để trao đổi về tuyến xe và cách mở bán vé."
                    : "Bộ phận hỗ trợ sẽ kiểm tra thông tin và phản hồi qua email này.",
            [(partner ? "Mã hồ sơ" : "Mã yêu cầu", reader.GetString(1))],
            "Hãy giữ mã này để tiện trao đổi với BLUE khi cần bổ sung thông tin.");
    }
}
