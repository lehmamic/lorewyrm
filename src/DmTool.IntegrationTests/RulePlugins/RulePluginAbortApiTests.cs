using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Logging;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class RulePluginAbortApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Version = "1.999.0";

    private const string Sentence =
        $"The rule plugin Hostile Rules {Version} could not finish the check. This is not because of your input. Nothing was changed.";

    private const string Character =
        """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[]}""";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnAbortIsExplainedToTheAppAndTheAgentAndLogged()
    {
        await InstallMemoryBombAsync();
        var logs = new RecordingLogs();
        await using var logged = factory.WithWebHostBuilder(builder => builder.ConfigureLogging(logging => logging.AddProvider(logs)));
        var subject = Guid.NewGuid().ToString();
        using var client = logged.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.SubjectHeader, subject);
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.NameHeader, "Ada");
        var campaignId = await client.CreateCampaignAsync();

        var result = await client.GraphQLAsync(
            "query($campaignId: ID!, $character: String!) { characterRolls(campaignId: $campaignId, character: $character) { id } }",
            new { campaignId, character = Character },
            allowErrors: true);

        var error = result.GetProperty("errors")[0];
        Assert.Equal(Sentence, error.GetProperty("message").GetString());
        var extensions = error.GetProperty("extensions");
        Assert.Equal("RULE_PLUGIN_FAILED", extensions.GetProperty("code").GetString());
        var plugin = extensions.GetProperty("plugin");
        Assert.Equal(("dnd-2024", Version), (plugin.GetProperty("id").GetString(), plugin.GetProperty("version").GetString()));
        Assert.Equal("Feindliche Regeln", plugin.GetProperty("name").GetProperty("de").GetString());
        Assert.DoesNotContain("memory limit", result.GetRawText(), StringComparison.Ordinal);

        var (isError, text) = await client.TryCallToolAsync(
            "describe_character_rolls",
            new { campaignId = GuidOf(campaignId), character = JsonDocument.Parse(Character).RootElement });

        Assert.True(isError, text);
        Assert.Contains(Sentence, text, StringComparison.Ordinal);
        Assert.DoesNotContain("memory limit", text, StringComparison.Ordinal);

        var aborts = logs.Messages.Where(message => message.Contains(" aborted ", StringComparison.Ordinal)).ToArray();
        Assert.Equal(2, aborts.Length);
        Assert.All(aborts, message => Assert.StartsWith(
            $"Rule plugin dnd-2024 {Version} aborted describeRolls with MemoryLimit: exceeded the memory limit",
            message,
            StringComparison.Ordinal));
    }

    private static Guid GuidOf(string nodeId) =>
        Guid.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(nodeId)).Split(':')[1]);

    private async Task InstallMemoryBombAsync()
    {
        var folder = ApiFactory.DndPluginDist;
        var manifest = JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(folder, "manifest.json"), Token))!;
        manifest["version"] = Version;
        manifest["name"] = new JsonObject { ["en"] = "Hostile Rules", ["de"] = "Feindliche Regeln" };
        var fixture = await File.ReadAllTextAsync(
            Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "hostile", "memory-bomb.js"), Token);
        var script = fixture.Replace("deriveStats()", "deriveStats() { return { values: {} }; },\n  describeRolls()", StringComparison.Ordinal);

        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of(
            ("manifest.json", Encoding.UTF8.GetBytes(manifest.ToJsonString())),
            ("system.js", Encoding.UTF8.GetBytes(script)),
            ("pack.json", await File.ReadAllBytesAsync(Path.Combine(folder, "pack.json"), Token))));

        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }

    private sealed class RecordingLogs : ILoggerProvider, ILogger
    {
        private readonly List<string> _messages = [];

        public IReadOnlyList<string> Messages
        {
            get
            {
                lock (_messages)
                {
                    return [.. _messages];
                }
            }
        }

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            lock (_messages)
            {
                _messages.Add(formatter(state, exception));
            }
        }

        public void Dispose()
        {
        }
    }
}
