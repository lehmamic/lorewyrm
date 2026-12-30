using DmTool.Application.Logging;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.Server.Tests.Logging;

public sealed partial class RedactionTests
{
    [Fact]
    public void ErasesPrivateContentAndKeepsTheRest()
    {
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings());
        var sink = new Sink();
        builder.ConfigureOpenTelemetry();
        builder.Logging.AddProvider(sink);
        using var host = builder.Build();

        LogFailed(host.Services.GetRequiredService<ILogger<RedactionTests>>(), "The Secret Keep", "42");

        var entry = Assert.Single(sink.Entries);
        Assert.DoesNotContain("The Secret Keep", entry, StringComparison.Ordinal);
        Assert.Contains("'' (42) failed", entry, StringComparison.Ordinal);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "'{Name}' ({Id}) failed.")]
    private static partial void LogFailed(ILogger logger, [PrivateContent] string name, string id);

    private sealed class Sink : ILoggerProvider, ILogger
    {
        public List<string> Entries { get; } = [];

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            var values = state as IEnumerable<KeyValuePair<string, object?>> ?? [];
            Entries.Add(formatter(state, exception) + " | " + string.Join(", ", values));
        }

        public void Dispose()
        {
        }
    }
}
