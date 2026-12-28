using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace BusTicketPlatform.BuildingBlocks.Messaging;

public sealed record MailJob(string Key, Guid Source, string Kind, int Attempt, long Fee, long Refund, Guid[] Tickets);

public sealed record TransactionalMail(string Recipient, string Title, string Intro,
    IReadOnlyList<(string Label, string Value)> Rows, string Note)
{
    public string? ActionUrl { get; init; }
    public List<(string Name, byte[] Content)> Files { get; } = [];

    public MailMessage Message(string from)
    {
        static string E(string text) => WebUtility.HtmlEncode(text);
        var address = new MailAddress(Recipient);
        var message = new MailMessage(new MailAddress(from, "BLUE"), address)
        {
            Subject = $"BLUE | {Title}",
            BodyEncoding = Encoding.UTF8,
            Body = $"{Intro}\n\n" + string.Join("\n", Rows.Select(r => $"{r.Label}: {r.Value}")) + $"\n{ActionUrl}\n{Note}"
        };
        var rows = string.Concat(Rows.Select(row =>
            $"<tr><td style='padding:10px'>{E(row.Label)}</td><td align='right' style='padding:10px'><b>{E(row.Value)}</b></td></tr>"));
        var action = ActionUrl is null ? "" : $"<p><a href='{E(ActionUrl)}' style='color:#1260cf'>Mở trang xác minh</a></p>";
        var html = $"""
            <div style="background:#f1f6fb;padding:24px 10px;font:16px/1.55 Arial,sans-serif;color:#193652">
              <div style="max-width:540px;margin:auto;padding:24px;background:white;border-radius:18px">
                <b style="color:#1260cf;font-size:24px;letter-spacing:2px">BLUE</b>
                <h1 style="font-size:24px;line-height:1.3">{E(Title)}</h1><p>{E(Intro)}</p>
                <table role="presentation" width="100%" style="color:#123563;background:#f1f6ff;border-radius:12px">{rows}</table>
                {action}<p>{E(Note)}</p>
              </div>
            </div>
            """;
        message.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(html, Encoding.UTF8, "text/html"));
        foreach (var file in Files)
            message.Attachments.Add(new Attachment(new MemoryStream(file.Content), file.Name, "application/pdf"));
        return message;
    }
}

public abstract class MailWorker(string connectionString, IConfiguration configuration, ILogger log) : BackgroundService
{
    protected abstract Task<TransactionalMail?> ComposeAsync(MailJob job, NpgsqlConnection db, CancellationToken ct);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (await ProcessNextAsync(stoppingToken)) continue;
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                log.LogError("Mail queue unavailable ({Error})", ex.GetType().Name);
            }
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }

    public async Task<bool> ProcessNextAsync(CancellationToken ct)
    {
        await using var db = new NpgsqlConnection(connectionString);
        await db.OpenAsync(ct);
        // Lease jobs without keeping a transaction open during SMTP. Recover after a process restart.
        await using var claim = new NpgsqlCommand("""
            UPDATE email_outbox SET attempts=attempts+1, due_at=now()+interval '3 minutes'
            WHERE job_key=(SELECT job_key FROM email_outbox WHERE result IS NULL AND due_at<=now()
              ORDER BY due_at, created_at, job_key LIMIT 1 FOR UPDATE SKIP LOCKED)
            RETURNING job_key,source_id,kind,attempts,coalesce(fee,0),coalesce(refund,0),coalesce(ticket_ids,'{}')
            """, db);
        MailJob job;
        await using (var reader = await claim.ExecuteReaderAsync(ct))
        {
            if (!await reader.ReadAsync(ct)) return false;
            job = new(reader.GetString(0), reader.GetGuid(1), reader.GetString(2), reader.GetInt32(3),
                reader.GetInt64(4), reader.GetInt64(5), reader.GetFieldValue<Guid[]>(6));
        }
        string? result;
        try
        {
            var mail = await ComposeAsync(job, db, ct);
            result = "skipped";
            if (mail != null && MailAddress.TryCreate(mail.Recipient, out var address) && address.Address == mail.Recipient)
            {
                var config = configuration.GetSection("Smtp");
                using var message = mail.Message(config["From"]!);
                using var client = new SmtpClient(config["Host"], int.Parse(config["Port"] ?? "587"))
                {
                    EnableSsl = bool.Parse(config["EnableSsl"] ?? "false")
                };
                if (!string.IsNullOrWhiteSpace(config["Username"]))
                    client.Credentials = new NetworkCredential(config["Username"], config["Password"]);
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
                timeout.CancelAfter(TimeSpan.FromSeconds(45));
                await client.SendMailAsync(message, timeout.Token);
                result = "sent";
            }
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            log.LogWarning("Email {Kind} attempt {Attempt} failed ({Error})", job.Kind, job.Attempt, ex.GetType().Name);
            result = job.Attempt >= 6 ? "failed" : null;
        }
        await using var finish = new NpgsqlCommand("""
            UPDATE email_outbox SET result=@result, finished_at=CASE WHEN @result IS NOT NULL THEN now() END,
                due_at=now()+interval '30 seconds' * power(2, attempts-1)
            WHERE job_key=@key AND attempts=@attempt
            """, db);
        finish.Parameters.AddWithValue("key", job.Key);
        finish.Parameters.AddWithValue("attempt", job.Attempt);
        finish.Parameters.AddWithValue("result", NpgsqlTypes.NpgsqlDbType.Text, (object?)result ?? DBNull.Value);
        await finish.ExecuteNonQueryAsync(ct);
        return true;
    }
}
