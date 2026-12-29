using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Appearances;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.IntegrationTests.Compendium;

public sealed class RemovedCompendiumApiTests(SamplePacksFixture fixture) : IClassFixture<SamplePacksFixture>
{
    private const string Toad = "dnd-2024:monster:cave-toad";
    private const string Link = $"[toad](entry:{Toad})";

    private const string Removed =
        """
        {
          removedCompendium {
            entries { entryId packId name references { characters statblocks loot encounters markdownLinks } }
            layers { entryId }
            packs { packId references { characters statblocks loot encounters markdownLinks } }
          }
        }
        """;

    private const string References =
        """
        query($entryId: String, $packId: String) {
          compendiumReferences(entryId: $entryId, packId: $packId) {
            name
            references {
              place kind targetId name campaignId campaignName worldId worldName category sessionId isDeleted canOpen
              entries { entryId name }
            }
          }
        }
        """;

    private static readonly NodaTime.Instant Now = WorldFactory.CreatedAt;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private ApiFactory Api => fixture.Api;

    [Fact]
    public async Task ShowsAnAdministratorWhereARemovedEntryIsUsedInEveryCollection()
    {
        using var administrator = Api.CreateAdministratorClient();
        await SeedAsync();
        await UploadWithoutTheToadAsync(administrator);

        var removed = (await ReadAsync(administrator, Removed)).GetProperty("removedCompendium");

        var entry = Assert.Single(removed.GetProperty("entries").EnumerateArray());
        Assert.Equal(Toad, entry.GetProperty("entryId").GetString());
        Assert.Equal(
            """{"characters":1,"statblocks":1,"loot":1,"encounters":1,"markdownLinks":5}""",
            entry.GetProperty("references").GetRawText());
        var found = (await ReadAsync(administrator, References, new { entryId = Toad }))
            .GetProperty("compendiumReferences").GetProperty("references").EnumerateArray().ToArray();
        Assert.Equal(9, found.Length);
        Assert.Equal(
            ["ARTICLE", "CAMPAIGN", "CHARACTER", "ENCOUNTER", "SESSION", "SESSION_LOG", "STATBLOCK", "WORLD"],
            found.Select(reference => reference.GetProperty("kind").GetString()).Distinct().Order(StringComparer.Ordinal));
        Assert.All(found, reference => Assert.False(reference.GetProperty("canOpen").GetBoolean()));
        Assert.True(Assert.Single(found, reference => reference.GetProperty("kind").GetString() == "STATBLOCK")
            .GetProperty("isDeleted").GetBoolean());
        Assert.Equal(
            JsonValueKind.Null,
            (await ReadAsync(administrator, References, new { entryId = "dnd-2024:spell:ember-dart" }))
            .GetProperty("compendiumReferences").ValueKind);

        using var other = Api.CreateClientFor(Guid.NewGuid().ToString());
        foreach (var query in new[] { Removed, References })
        {
            var refused = await other.GraphQLAsync(query, new { entryId = Toad }, allowErrors: true);
            Assert.Equal("FORBIDDEN", refused.GetProperty("errors")[0].GetProperty("extensions").GetProperty("code").GetString());
        }
    }

    private async Task SeedAsync()
    {
        await using var scope = Api.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var owner = UserId.New();
        var entry = CompendiumEntryId.From(Toad);

        var world = World.CreateOwn(owner, "Aerthos", Link, Appearance.Default, Now);
        await services.GetRequiredService<IWorldRepository>().AddAsync(world, Token);
        var campaign = Campaign.Start(
            world, owner, CampaignKind.Campaign, "The Sunken Crown", Link, RuleSystemCatalog.Get(RuleSystemCatalog.DnD2024),
            1, 1, Party.Empty, Rhythm.ByArrangement, Appearance.Default, Now);
        await services.GetRequiredService<ICampaignRepository>().AddAsync(campaign, Token);

        var state = $$$"""{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"{{{Toad}}}"}]}""";
        var character = Character.StartForCampaign(
            campaign.Id, owner, RuleSystemCatalog.DnD2024, "create", "class", state, PluginVersion.From("1.0.0"), Now);
        await services.GetRequiredService<ICharacterRepository>().AddAsync(character, Token);

        var statblock = Statblock.Create(campaign.Id, "Toad", "{}", notes: null, PluginVersion.From("1.0.0"), Now, entry);
        statblock.Delete(Now);
        await services.GetRequiredService<IStatblockRepository>().AddAsync(statblock, Token);

        var article = Article.Create(ContentLanguage.English, ArticleScope.OfWorld(world.Id), "Swamp", ArticleCategory.Person, null, Link, Now);
        await services.GetRequiredService<IArticleRepository>().AddAsync(article, Token);

        var encounter = Encounter.Create(campaign.Id, "Ambush", [], null, Now);
        encounter.ChangeCombatants(
            [
                new Combatant(
                    CombatantId.New(), "Toad", CombatantSource.OfEntry(entry), CombatantSide.Enemy, 1,
                    [new CombatantLoot(LootItem.OfEntry(entry))]),
            ],
            Now);
        await services.GetRequiredService<IEncounterRepository>().AddAsync(encounter, Token);

        var session = Session.Create(campaign.Id, "One", null, Now);
        session.ChangeNotes(Link, Now);
        await services.GetRequiredService<ISessionRepository>().AddAsync(session, Token);

        var log = SessionLog.Create(session, owner, SessionLogKind.GameMaster, Link, null, null, Now);
        await services.GetRequiredService<ISessionLogRepository>().AddAsync(log, Token);
    }

    private static async Task UploadWithoutTheToadAsync(HttpClient administrator)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var pack = JsonNode.Parse(sample.Pack)!;
        pack["manifest"]!["version"] = "9.0.0";
        var entries = pack["entries"]!.AsArray();
        entries.Remove(entries.Single(entry => entry!["id"]!.GetValue<string>() == Toad));
        using var content = new ByteArrayContent(ContentPackArchive.Of(sample with { Pack = pack.ToJsonString() }));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        using var upload = await administrator.PostAsync("/admin/content-packs", content, Token);
        Assert.True(upload.IsSuccessStatusCode, await upload.Content.ReadAsStringAsync(Token));
    }

    private static async Task<JsonElement> ReadAsync(HttpClient client, string query, object? variables = null) =>
        (await client.GraphQLAsync(query, variables)).GetProperty("data");
}
