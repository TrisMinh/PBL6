using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Microsoft.Extensions.Configuration;

namespace BusTicketPlatform;

internal sealed class MailpitInbox : IAsyncDisposable
{
    private readonly IContainer container = new ContainerBuilder()
        .WithImage("axllent/mailpit:v1.27")
        .WithPortBinding(1025, true)
        .WithPortBinding(8025, true)
        .WithWaitStrategy(Wait.ForUnixContainer().UntilPortIsAvailable(1025).UntilPortIsAvailable(8025))
        .Build();

    public ConfigurationManager Config { get; } = new();
    public HttpClient Api { get; } = new();

    public async Task StartAsync()
    {
        await container.StartAsync();
        Config["Smtp:Host"] = container.Hostname;
        Config["Smtp:Port"] = container.GetMappedPublicPort(1025).ToString();
        Config["Smtp:From"] = "blue@example.test";
        Api.BaseAddress = new Uri($"http://{container.Hostname}:{container.GetMappedPublicPort(8025)}");
    }

    public async ValueTask DisposeAsync()
    {
        Api.Dispose();
        await container.DisposeAsync();
    }
}
