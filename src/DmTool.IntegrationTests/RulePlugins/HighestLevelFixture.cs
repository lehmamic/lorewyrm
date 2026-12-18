using System.Net.Http.Headers;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.Testing;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class HighestLevelFixture : IAsyncLifetime
{
    private const string Source = "srd-5-2-1";

    public ApiFactory WithoutContentPack { get; } = new() { PackPath = string.Empty };

    public ApiFactory WithSrdInTheCompendium { get; } = new() { PackPath = string.Empty };

    public async ValueTask InitializeAsync()
    {
        await Task.WhenAll(
            WithoutContentPack.InitializeAsync().AsTask(),
            WithSrdInTheCompendium.InitializeAsync().AsTask());
        using var administrator = WithSrdInTheCompendium.CreateAdministratorClient();
        using var content = new ByteArrayContent(
            ContentPackArchive.Of(new SampleContentPack(SrdPack(), new Dictionary<string, byte[]>())));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var response = await administrator.PostAsync(
            "/admin/content-packs", content, TestContext.Current.CancellationToken);

        Assert.True(
            response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    public async ValueTask DisposeAsync()
    {
        await WithoutContentPack.DisposeAsync();
        await WithSrdInTheCompendium.DisposeAsync();
    }

    private static string SrdPack()
    {
        var plugin = JsonNode.Parse(
            File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "rule-plugins", "dnd-2024", "pack.json")))!;
        var entries = plugin["entries"]!.AsArray();
        foreach (var entry in entries)
        {
            entry!["schemaVersion"] = 1;
            entry["sources"] = new JsonArray(new JsonObject { ["source"] = Source });
            if (entry["name"]!["de"] is null || entry["description"] is { } text && text["de"] is null)
            {
                entry["untranslated"] = new JsonArray("de");
            }
        }

        var manifest = JsonNode.Parse(
            $$"""
            {
              "id": "srd-copy", "system": "dnd-2024", "version": "1.0.0", "schemaVersion": 1,
              "name": { "en": "SRD", "de": "SRD" }, "originalLanguage": "en", "languages": ["en", "de"],
              "sources": [{ "id": "{{Source}}", "kind": "srd", "name": { "en": "SRD", "de": "SRD" }, "license": "CC-BY-4.0" }]
            }
            """);
        return new JsonObject { ["manifest"] = manifest, ["entries"] = entries.DeepClone() }.ToJsonString();
    }
}
