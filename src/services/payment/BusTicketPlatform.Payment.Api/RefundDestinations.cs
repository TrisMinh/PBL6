using System.Text.Json;
using BusTicketPlatform.Payment.Infrastructure;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Caching.Memory;
using Npgsql;

namespace BusTicketPlatform.Payment.Api;

public static partial class PaymentEndpoints
{
    public sealed record Destination(string BankBin, string BankName, string AccountNumber, string AccountHolder);
    public sealed record SubmitDestination(string BankBin, string AccountNumber, string AccountHolder, Guid? Version);
    public sealed record ApproveDestination(Guid Version);

    private static async Task<Dictionary<string, string>> Banks(HttpContext ctx)
    {
        var cache = ctx.RequestServices.GetRequiredService<IMemoryCache>();
        if (cache.TryGetValue("vietqr-banks", out Dictionary<string,string>? found) && found != null) return found;
        var client = ctx.RequestServices.GetRequiredService<IHttpClientFactory>().CreateClient("banks");
        try
        {
            var json = await client.GetFromJsonAsync<JsonElement>("https://api.vietqr.io/v2/banks", ctx.RequestAborted);
            var list = new Dictionary<string,string>();
            foreach (var bank in json.GetProperty("data").EnumerateArray())
            {
                if (bank.GetProperty("transferSupported").ToString() != "1") continue;
                var bin = bank.GetProperty("bin").GetString();
                var name = bank.GetProperty("shortName").GetString();
                if (bin is { Length: 6 } && bin.All(char.IsAsciiDigit) && !string.IsNullOrWhiteSpace(name))
                    list[bin] = name;
            }
            if (list.Count > 0) return cache.Set("vietqr-banks", list, TimeSpan.FromHours(12));
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException or KeyNotFoundException or InvalidOperationException)
        {
            ctx.RequestAborted.ThrowIfCancellationRequested();
        }
        // Last known list of transfer-enabled banks for outages.
        using var file = typeof(PaymentEndpoints).Assembly.GetManifestResourceStream("vietqr.banks")!;
        return cache.Set("vietqr-banks", JsonSerializer.Deserialize<Dictionary<string,string>>(file)!, TimeSpan.FromMinutes(10));
    }

    private static void MapRefundDestinations(RouteGroupBuilder api)
    {
        api.MapGet("/refunds/banks", async Task<IResult> (HttpContext ctx) => Results.Ok(await Banks(ctx)));
        api.MapGet("/refunds/{id:guid}/destination", (Guid id, HttpContext ctx) => HandleDestination(id, ctx, false));
        api.MapPut("/refunds/{id:guid}/destination", (Guid id, HttpContext ctx, SubmitDestination body) => HandleDestination(id, ctx, false, body));
        api.MapGet("/admin/refunds/{id:guid}/destination", (Guid id, HttpContext ctx) => HandleDestination(id, ctx, true));
        api.MapPut("/admin/refunds/{id:guid}/approve", (Guid id, HttpContext ctx, ApproveDestination body) => HandleDestination(id, ctx, true, approval: body));
    }

    private static async Task<IResult> HandleDestination(Guid id, HttpContext ctx, bool admin,
        SubmitDestination? input = null, ApproveDestination? approval = null)
    {
        ctx.Response.Headers.CacheControl = "no-store";
        var actor = ActorOf(ctx);
        if (actor is null) return Results.Unauthorized();
        if (admin && !actor.Has("PLATFORM_ADMIN", "PLATFORM_FINANCE")) return Results.Forbid();
        var ct = ctx.RequestAborted;
        var protector = ctx.RequestServices.GetRequiredService<IDataProtectionProvider>().CreateProtector("RefundDestination.v1", id.ToString());
        string? encrypted = null;
        if (input != null)
        {
            var holder = input.AccountHolder?.Trim();
            if (input.BankBin is not { Length: 6 } || input.AccountNumber is not { Length: >= 4 and <= 24 }
                || !input.AccountNumber.All(char.IsAsciiDigit) || holder is not { Length: >= 2 and <= 100 }
                || !holder.Any(char.IsLetter) || holder.Any(char.IsControl)
                || !(await Banks(ctx)).TryGetValue(input.BankBin, out var bankName)) return Results.BadRequest();
            encrypted = protector.Protect(JsonSerializer.Serialize(new Destination(input.BankBin, bankName, input.AccountNumber, holder)));
        }
        var options = ctx.RequestServices.GetRequiredService<PaymentDatabaseOptions>();
        await using var db = new NpgsqlConnection(options.ConnectionString);
        await db.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        await using var query = new NpgsqlCommand("""
            SELECT r.status,r.destination_cipher,r.destination_version,r.destination_approved_at
            FROM refunds r JOIN payments p ON p.id=r.payment_id
            WHERE r.id=@id AND p.provider='SEPAY' AND (@admin OR p.customer_id_external=@user)
            FOR UPDATE OF r
            """, db, tx);
        query.Parameters.AddWithValue("id", id);
        query.Parameters.AddWithValue("admin", admin);
        query.Parameters.AddWithValue("user", actor.UserId);
        await using var row = await query.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) return Results.NotFound();
        if (row.GetString(0) is not ("REQUESTED" or "PROCESSING")) return Results.Conflict(new { message = "Refund details have changed." });
        var cipher = row.IsDBNull(1) ? null : row.GetString(1);
        Guid? version = row.IsDBNull(2) ? null : row.GetGuid(2);
        var approved = !row.IsDBNull(3);
        await row.CloseAsync();
        if (input != null || approval != null)
        {
            if (approved || (input?.Version ?? approval?.Version) != version || (approval != null && cipher == null))
                return Results.Conflict(new { message = "Refund details have changed." });
            await using var update = new NpgsqlCommand(input != null
                ? "UPDATE refunds SET destination_cipher=@cipher,destination_version=@version,updated_at=NOW() WHERE id=@id"
                : "UPDATE refunds SET destination_approved_by=@user,destination_approved_at=NOW(),updated_at=NOW() WHERE id=@id", db, tx);
            update.Parameters.AddWithValue("id", id);
            if (input != null)
            {
                update.Parameters.AddWithValue("cipher", encrypted!);
                update.Parameters.AddWithValue("version", Guid.NewGuid());
            }
            else update.Parameters.AddWithValue("user", actor.UserId);
            await update.ExecuteNonQueryAsync(ct);
            await tx.CommitAsync(ct);
            return Results.Ok(new { saved = true });
        }
        var destination = cipher == null ? null : JsonSerializer.Deserialize<Destination>(protector.Unprotect(cipher));
        if (!admin && destination != null)
            destination = destination with { AccountNumber = "•••• " + destination.AccountNumber[^4..] };
        return Results.Ok(new { destination, version, approved });
    }
}
