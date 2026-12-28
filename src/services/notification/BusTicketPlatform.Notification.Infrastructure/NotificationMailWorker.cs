using BusTicketPlatform.BuildingBlocks.Messaging;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace BusTicketPlatform.Notification.Infrastructure;

public sealed class NotificationMailWorker(NotificationDatabaseOptions options, IConfiguration configuration,
    ILogger<NotificationMailWorker> log) : MailWorker(options.ConnectionString, configuration, log)
{
    protected override async Task<TransactionalMail?> ComposeAsync(MailJob job, NpgsqlConnection db, CancellationToken ct)
    {
        await using var cmd = new NpgsqlCommand("""
            SELECT payload->>'email',reference FROM customer_requests WHERE id=@id AND kind=@kind
            """, db);
        cmd.Parameters.AddWithValue("id", job.Source);
        cmd.Parameters.AddWithValue("kind", job.Kind);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct) || reader.IsDBNull(0)) return null;
        var partner = job.Kind == "partner";
        return new(reader.GetString(0),
            partner ? "Đã nhận đăng ký hợp tác" : "BLUE đã nhận yêu cầu hỗ trợ",
            partner ? "Cảm ơn quý nhà xe đã quan tâm đến BLUE. Chúng tôi sẽ liên hệ với người đại diện để trao đổi về tuyến xe và cách mở bán vé."
                    : "Bộ phận hỗ trợ sẽ kiểm tra thông tin và phản hồi qua email này.",
            [(partner ? "Mã hồ sơ" : "Mã yêu cầu", reader.GetString(1))],
            "Hãy giữ mã này để tiện trao đổi với BLUE khi cần bổ sung thông tin.");
    }
}
