using System.Net.Http.Headers;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class CharacterOptionsFixture : IAsyncLifetime
{
    public const string BookBackground = "dnd-2024:background:reed-cutter";
    public const string BookFeat = "dnd-2024:feat:marsh-sense";
    public const string BookArmor = "dnd-2024:armor:reed-mail";
    public const string RetiredFeat = "dnd-2024:feat:retired-rite";
    public const string OpenBackground = "dnd-2024:background:ferry-hand";
    public const string OpenBackgroundWithBookFeat = "dnd-2024:background:marsh-guide";
    public const string OpenBackgroundWithRetiredFeat = "dnd-2024:background:rite-keeper";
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
          },
          {
            "id": "dnd-2024:background:ferry-hand", "type": "background", "schemaVersion": 1,
            "name": { "en": "Ferry Hand", "de": "Fährgehilfe" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-srd" }]
          },
          {
            "id": "dnd-2024:background:marsh-guide", "type": "background", "schemaVersion": 1,
            "name": { "en": "Marsh Guide", "de": "Moorführer" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-srd" }],
            "grants": [{ "type": "entry", "entry": "dnd-2024:feat:marsh-sense" }]
          },
          {
            "id": "dnd-2024:background:rite-keeper", "type": "background", "schemaVersion": 1,
            "name": { "en": "Rite Keeper", "de": "Ritenhüter" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-srd" }],
            "grants": [{ "type": "entry", "entry": "dnd-2024:feat:retired-rite" }]
          },
          {
            "id": "dnd-2024:feat:retired-rite", "type": "feat", "schemaVersion": 1,
            "name": { "en": "Retired Rite", "de": "Alter Ritus" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-srd" }]
          },
          {
            "id": "dnd-2024:armor:reed-mail", "type": "armor", "schemaVersion": 1,
            "name": { "en": "Reed Mail", "de": "Schilfpanzer" },
            "description": { "en": "Invented test text.", "de": "Erfundener Testtext." },
            "sources": [{ "source": "sample-book", "page": 5 }],
            "data": { "category": "heavy", "baseArmorClass": 17 }
          }
        ]
        """;

    public ApiFactory Api { get; } = new() { PackPath = string.Empty };

    public async ValueTask InitializeAsync()
    {
        await Api.InitializeAsync();
        await ImportAsync();
    }

    public ValueTask DisposeAsync() => Api.DisposeAsync();

    public Task RetireFeatAsync() => ImportAsync(RetiredFeat);

    private async Task ImportAsync(string? without = null)
    {
        using var administrator = Api.CreateAdministratorClient();
        using var content = new ByteArrayContent(ContentPackArchive.Of(Pack(without)));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var response = await administrator.PostAsync("/admin/content-packs", content, TestContext.Current.CancellationToken);

        Assert.True(
            response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    private static SampleContentPack Pack(string? without)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        var entries = pack["entries"]!.AsArray();
        foreach (var entry in JsonNode.Parse(Entries)!.AsArray()
                     .Where(entry => entry!["id"]!.GetValue<string>() != without))
        {
            entries.Add(entry!.DeepClone());
        }

        if (without is not null)
        {
            pack["manifest"]!["version"] = "1.1.0";
        }

        return new SampleContentPack(pack.ToJsonString(), sample.Images);
    }
}
