using BusTicketPlatform.BuildingBlocks.AspNetCore;
using BusTicketPlatform.BuildingBlocks.AspNetCore.Auth;
using BusTicketPlatform.BuildingBlocks.AspNetCore.Health;
using BusTicketPlatform.Payment.Api;
using BusTicketPlatform.Payment.Application;
using BusTicketPlatform.Payment.Infrastructure;
using Microsoft.Extensions.Diagnostics.HealthChecks;

using Microsoft.AspNetCore.DataProtection;

var builder = WebApplication.CreateBuilder(args);
var protection = builder.Services.AddDataProtection().SetApplicationName("BLUE.Payment");
if (builder.Configuration["RefundKeyPath"] is { Length: > 0 } keyPath)
    protection.PersistKeysToFileSystem(new DirectoryInfo(keyPath));
builder.Services.AddMemoryCache();
builder.Services.AddHttpClient("banks", client => client.Timeout = TimeSpan.FromSeconds(4));
builder.Services.AddBuildingBlocks();
builder.Services.AddPaymentInfrastructure(builder.Configuration);
builder.Services.AddHttpClient<ISePayOrderLookup, SePayOrderLookup>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(5);
    client.MaxResponseContentBufferSize = 256 * 1024;
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddTransient<SePayReconciliation>();
builder.Services.AddHostedService<SePayReconciliationWorker>();
builder.Services.AddPlatformJwt(builder.Configuration);
builder.Services.AddPlatformOpenApi();
builder.Services.ConfigureHttpJsonOptions(options => options.SerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase);
builder.Services.AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live", "ready", "startup"])
    .AddPaymentDatabaseCheck();
builder.Services.AddPlatformSwaggerCors();
var app = builder.Build();
app.UsePlatformSwaggerCors();
app.UseBuildingBlocks();
app.UseAuthentication();
app.UseAuthorization();
app.MapPlatformHealth();
app.MapPlatformOpenApi();
app.MapPaymentEndpoints();
app.MapAdminPaymentAudit();
app.Run();
public partial class Program;

namespace BusTicketPlatform.Payment.Api { public sealed class PaymentApiMarker; }
