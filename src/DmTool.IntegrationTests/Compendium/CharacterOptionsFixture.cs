using System.Net.Http.Headers;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class CharacterOptionsFixture : IAsyncLifetime
{
    public const string BookBackground = "dnd-2024:background:reed-cutter";
    public const string BookFeat = "dnd-2024:feat:marsh-sense";
    public const string SrdSpecies = "dnd-2024:species:marshling";

    private const string Entries =
        """
        [
          {
            "id": "dnd-2024:background:reed-cutter", "type": "background", "schemaVersion": 1,
            "name": { "en": "Reed Cutter", "de": "Schilfschneider" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-book", "page": 3 }],
            "grants": [
              { "type": "entry", "entry": "dnd-2024:skill:survival", "as": "proficiency" },
              { "type": "value", "target": "initiative", "amount": 7 }
            ]
          },
          {
            "id": "dnd-2024:feat:marsh-sense", "type": "feat", "schemaVersion": 1,
            "name": { "en": "Marsh Sense", "de": "Moorgespür" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-book", "page": 4 }]
          },
          {
            "id": "dnd-2024:species:marshling", "type": "species", "schemaVersion": 1,
            "name": { "en": "Marshling", "de": "Moorling" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-srd" }]
          }
        ]
        """;

    public ApiFactory Api { get; } = new() { PackPath = string.Empty };

    public async ValueTask InitializeAsync()
    {
        await Api.InitializeAsync();
        using var administrator = Api.CreateAdministratorClient();
        using var content = new ByteArrayContent(ContentPackArchive.Of(Pack()));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var response = await administrator.PostAsync("/admin/content-packs", content, TestContext.Current.CancellationToken);

        Assert.True(
            response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    public ValueTask DisposeAsync() => Api.DisposeAsync();

    private static SampleContentPack Pack()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        var entries = pack["entries"]!.AsArray();
        foreach (var entry in JsonNode.Parse(Entries)!.AsArray())
        {
            entries.Add(entry!.DeepClone());
        }

        return new SampleContentPack(pack.ToJsonString(), sample.Images);
    }
}
