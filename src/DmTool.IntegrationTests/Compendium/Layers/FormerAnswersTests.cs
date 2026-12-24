using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Infrastructure.Persistence.Serialization;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.RulePlugins;

namespace DmTool.IntegrationTests.Compendium.Layers;

public sealed class FormerAnswersTests : IAsyncLifetime
{
    private const string Character = """{"systemId":"dnd-2024","values":{"int":12},"choices":{},"entries":[]}""";

    private const string Query =
        """
        query($ids: [String!]!, $campaign: ID!, $character: String!) {
          en: compendiumEntriesByIds(ids: $ids, campaignId: $campaign) { ...Entry }
          de: compendiumEntriesByIds(ids: $ids, campaignId: $campaign, locale: "de") { ...Entry }
          withoutCampaign: compendiumEntriesByIds(ids: $ids) { id restricted textSource imageId }
          ownBooks: compendiumEntriesByIds(ids: $ids, includeOwnBooks: true) { id restricted textSource imageId }
          spells: compendiumFilters(systemId: "dnd-2024", type: "spell", campaignId: $campaign) { ...Filters }
          monsters: compendiumFilters(systemId: "dnd-2024", type: "monster", campaignId: $campaign) { ...Filters }
          mausritter: compendiumFilters(systemId: "mausritter", type: "item", campaignId: $campaign) { ...Filters }
          checkPrerequisites(entryIds: $ids, character: $character, campaignId: $campaign) { entryId found met unmet { description condition } }
          campaign: node(id: $campaign) {
            ... on Campaign {
              en: compendiumLinkTargets { entryId type name }
              de: compendiumLinkTargets(locale: "de") { entryId type name }
            }
          }
        }
        fragment Filters on CompendiumFilters { types { type count } facets { key label values { value label count } } }
        fragment Entry on CompendiumEntry {
          id systemId type slug packId name description language restricted removed textSource
          sources { source kind page } tags imageId imageUrl imageAlt imageCredit
          data choices grants rolls progression prerequisites params capacity schemaVersion
          facets { key label values } rarity { level name }
          resolvedRolls { id type text damage { id text } }
        }
        """;

    private static readonly JsonSerializerOptions Readable =
        new() { WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private readonly ApiFactory _factory = new() { PackPath = string.Empty, BundlesBringTheirCompendium = false };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public ValueTask InitializeAsync() => _factory.InitializeAsync();

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    [Fact]
    public async Task EveryFormerDocumentAnswersAsBeforeTheMigration()
    {
        MongoSerialization.Register();
        await FormerCompendium.InsertAsync(_factory.Database, Token);

        var answers = new JsonObject
        {
            ["nothing"] = await AskAsync(),
            ["firstBook"] = await AskAsync(FormerCompendium.FirstBook),
            ["secondBook"] = await AskAsync(FormerCompendium.SecondBook),
            ["bothBooks"] = await AskAsync(FormerCompendium.FirstBook, FormerCompendium.SecondBook),
            ["books"] = await CountBooksAsync(),
        };

        var expected = await File.ReadAllTextAsync(FormerCompendium.PathOf("former-answers.json"), Token);
        Assert.Equal(expected.TrimEnd(), answers.ToJsonString(Readable));
    }

    private async Task<JsonNode> AskAsync(params string[] books)
    {
        using var client = _factory.CreateClientFor(Guid.NewGuid().ToString());
        var campaign = await _factory.CreateCampaignWithBooksAsync(client, books);
        var campaignId = BookClient.ToGuid(campaign);

        var result = await client.GraphQLAsync(Query, new { ids = FormerCompendium.EntryIds, campaign, character = Character });
        var images = new JsonObject();
        foreach (var id in FormerCompendium.ImageIds)
        {
            using var inCampaign = await client.GetAsync($"/images/{id}?campaignId={campaignId}", Token);
            using var alone = await client.GetAsync($"/images/{id}", Token);
            images[id.ToString()] = $"{(int)inCampaign.StatusCode} {(int)alone.StatusCode}";
        }

        return JsonNode.Parse(new JsonObject
        {
            ["compendium"] = JsonNode.Parse(result.GetProperty("data").GetRawText()),
            ["images"] = images,
        }.ToJsonString().Replace(campaignId.ToString(), "campaign", StringComparison.OrdinalIgnoreCase))!;
    }

    private async Task<JsonNode> CountBooksAsync()
    {
        using var administrator = _factory.CreateAdministratorClient();
        var result = await administrator.GraphQLAsync("{ books(includeOpen: true) { id entryCount } }");
        return JsonNode.Parse(result.GetProperty("data").GetProperty("books").GetRawText())!;
    }
}
