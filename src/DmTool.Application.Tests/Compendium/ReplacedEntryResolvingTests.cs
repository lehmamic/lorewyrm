using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Articles;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterPlay;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Compendium.Queries.CheckPrerequisites;
using DmTool.Application.Compendium.Queries.GetCompendiumEntries;
using DmTool.Application.Compendium.Queries.SearchCompendium;
using DmTool.Application.Exceptions;
using DmTool.Application.Links.Queries.ListCompendiumLinkTargets;
using DmTool.Application.RulePlugins;
using DmTool.Application.Tests.RulePlugins;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NodaTime;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Compendium;

public sealed class ReplacedEntryResolvingTests
{
    private const string Marsh = "dnd-2024:feature:marsh-sense";
    private const string Bog = "dnd-2024:feature:bog-sense";
    private const string Fen = "dnd-2024:feature:fen-sense";
    private const string Surveyor = "dnd-2024:background:surveyor";
    private const string Soaked = "dnd-2024:rule:soaked";
    private const string Drenched = "dnd-2024:rule:drenched";
    private const string Sodden = "dnd-2024:rule:sodden";
    private const string OldToken = "dnd-2024:item:old-token";
    private const string Token2 = "dnd-2024:item:token";

    private const string Pack =
        """
        {
          "entries": [
            { "id": "dnd-2024:item:token", "type": "item", "name": { "en": "Token" }, "replaces": ["dnd-2024:item:old-token"],
              "data": { "with": "dnd-2024:feature:marsh-sense" } }
          ],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] }
          ]
        }
        """;

    private readonly HandlerContext _context = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly Campaign _campaign;

    public ReplacedEntryResolvingTests()
    {
        _campaign = _context.Has(CampaignFactory.Start(_context.Has(WorldFactory.Own(_context.SignedIn)), _context.SignedIn));
        _context.Has(Plugin("1.0.0", pack: Pack));
        Seed(Marsh, removedAt: WorldFactory.CreatedAt);
        Seed(Bog, [Marsh], removedAt: WorldFactory.CreatedAt);
        Seed(Fen, [Bog]);
        Seed(Surveyor, data: $$"""{"grants":["{{Marsh}}"],"note":"[sense](entry:{{Marsh}})"}""");
        Seed(Drenched, [Soaked, Sodden]);
        _context.SourceAccess.UnlockedBooks.Add(Book);
        _engine
            .InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), Arg.Any<string>(), Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => ParseJson(call.ArgAt<string>(2) == PluginOperation.DescribeRolls ? "[]" : """{"values":{}}"""));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AFormerIdAnswersWithTheLastEntryOfTheChain()
    {
        var entry = Assert.Single(await ByIds(Marsh, Bog, Fen));

        Assert.Equal((Fen, false), (entry.Id, entry.Removed));
        Assert.Equal([Bog, Marsh], entry.ReplacedIds);
    }

    [Fact]
    public async Task RulesThatNameAFormerIdNameTheNewOne()
    {
        var entry = Assert.Single(await ByIds(Surveyor));
        var found = await new SearchCompendiumQueryHandler(
                _context.Compendium, _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess,
                _context.FacetCatalog, _context.RarityCatalog, _context.EntryListOrderCatalog)
            .Handle(new SearchCompendiumQuery("dnd-2024", CampaignId: _context.SourceAccess.CampaignWithBooks), Token);

        var expected = $$"""{"grants":["{{Fen}}"],"note":"[sense](entry:{{Fen}})"}""";
        AssertJson(expected, entry.Data!);
        AssertJson(expected, found.Entries.Single(known => known.Id == Surveyor).Data!);
        Assert.Equal([Bog, Marsh], found.Entries.Single(known => known.Id == Fen).ReplacedIds);
    }

    [Fact]
    public async Task ALinkTargetNamesItsFormerIds()
    {
        var targets = await new ListCompendiumLinkTargetsQueryHandler(
                _context.Compendium, _context.SourceAccess, _context.EntryReplacementCatalog)
            .Handle(new ListCompendiumLinkTargetsQuery("dnd-2024", _context.SourceAccess.CampaignWithBooks, SourceScope.Campaign, "en"), Token);

        Assert.Equal([Bog, Marsh], targets.Single(target => target.EntryId == Fen).ReplacedIds);
    }

    [Fact]
    public async Task ALockedNewEntryGivesNoRulesAndCannotBeChosen()
    {
        _context.SourceAccess.UnlockedBooks.Clear();

        var entry = Assert.Single(await ByIds(Marsh));

        Assert.Equal((Fen, true, null, null), (entry.Id, entry.Restricted, entry.Data, entry.Description));
        var refused = await Assert.ThrowsAsync<ReferenceNotFoundException>(() => Loot(Marsh));
        Assert.Contains("not unlocked", refused.Message, StringComparison.Ordinal);
        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => PatchAsync(Finished(), $$$"""{"conditions":{"{{{Marsh}}}":1}}"""));
    }

    [Fact]
    public async Task APrerequisiteIsMetByACharacterWithTheFormerId()
    {
        _context.Compendium.Seed(Entry("dnd-2024:feat:wader", prerequisites: $$"""{"has":"{{Fen}}"}""") );

        var check = Assert.Single(await new CheckPrerequisitesQueryHandler(
                _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess)
            .Handle(
                new CheckPrerequisitesQuery(["dnd-2024:feat:wader"], ParseJson(State(Marsh)), _context.SourceAccess.CampaignWithBooks),
                Token));

        Assert.True(check.Met);
    }

    [Fact]
    public async Task SavedReferencesAreStoredWithTheNewId()
    {
        var loot = Assert.Single(await Loot(Marsh));
        var (statblock, _) = await _context.NpcReferences.ResolveStatblockAsync(
            _campaign, KeepingNpc(), new NpcStatblockData(EntryId: Marsh), Token);

        Assert.Equal(Fen, loot.EntryId!.Value.Value);
        Assert.Equal(Fen, statblock!.EntryId!.Value.Value);
    }

    [Fact]
    public async Task TheCountOfLootSavedWithAFormerIdIsKept()
    {
        var saved = LootItem.OfEntry(CompendiumEntryId.From(Marsh), 4);

        var loot = Assert.Single(await _context.LootReferences.ResolveAsync(
            _campaign, [saved], [new LootItemData(EntryId: Fen)], [saved], (10, "An NPC"), Token));

        Assert.Equal((Fen, 4), (loot.EntryId!.Value.Value, loot.Count));
    }

    [Fact]
    public async Task LoadingACharacterFollowsFormerIdsWithoutWriting()
    {
        var character = Finished(Marsh);
        character.RecordCalculation(new CharacterCalculation(
            "1.0.0",
            WorldFactory.CreatedAt,
            "{}",
            new Dictionary<string, string>(),
            new Dictionary<ContentPackId, string>(),
            new Dictionary<CompendiumEntryId, UsedEntry>()));
        var saved = character.Version;

        var (loaded, _) = await _context.CharacterLoader(_engine).LoadForReadAsync(character.Id, _context.Policy, Token);

        Assert.Contains(Fen, loaded.State, StringComparison.Ordinal);
        Assert.DoesNotContain(Marsh, loaded.State, StringComparison.Ordinal);
        Assert.Equal(saved, loaded.Version);
    }

    [Fact]
    public async Task ADraftAndAPlayPatchLoadedBeforeTheImportAreStillAccepted()
    {
        var character = Draft(State(Marsh));
        await new SaveCharacterDraftCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.CharacterRuleEngine(_engine), _context.EntryReplacementCatalog, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new SaveCharacterDraftCommand(character.Id, "class", State(Marsh), "Mira"), Token);
        var finished = Finished();

        var changed = await PatchAsync(finished, $$$"""{"conditions":{"{{{Soaked}}}":1}}""");

        AssertJson(State(Fen), character.Draft!.State);
        AssertJson($$$"""{"conditions":{"{{{Drenched}}}":1}}""", changed);
        AssertJson("""{"conditions":{}}""", await PatchAsync(finished, $$$"""{"conditions":{"{{{Soaked}}}":null}}"""));
    }

    [Fact]
    public async Task ThePluginSeesOnlyNewIdsAlsoWhenItAsksForAFormerOne()
    {
        var engine = new AskingRuleEngine();
        engine.Asks(Marsh, OldToken);
        var session = await _context.CharacterRuleEngine(engine)
            .OpenAsync(_campaign, Plugin("1.0.0", pack: Pack), Token);

        await session.InvokeAsync(
            PluginOperation.DeriveStats,
            (RulePluginSchemas.CharacterDraft, ParseJson(State(Marsh))),
            RulePluginSchemas.DerivedStats,
            0,
            "en",
            Token);

        Assert.Equal(Fen, engine.LastSeen[Marsh]!.Value.GetProperty("id").GetString());
        var token = engine.LastSeen[OldToken]!.Value;
        Assert.Equal((Token2, Fen), (token.GetProperty("id").GetString(), token.GetProperty("data").GetProperty("with").GetString()));
        Assert.Equal([CompendiumEntryId.From(Fen)], session.UsedEntries.Keys);
    }

    [Fact]
    public async Task AChainOverTwoVersionsOfAPluginPackStillLeadsToTheLastEntry()
    {
        _context.Has(Plugin("1.1.0", pack: PackWith("dnd-2024:item:second-lamp", "dnd-2024:item:first-lamp")));
        _context.Has(Plugin("1.2.0", pack: PackWith("dnd-2024:item:third-lamp", "dnd-2024:item:second-lamp")));
        var character = Finished("dnd-2024:item:first-lamp");

        var (loaded, _) = await _context.CharacterLoader(_engine).LoadForReadAsync(character.Id, _context.Policy, Token);

        Assert.Contains("dnd-2024:item:third-lamp", loaded.State, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AChainOverADeletedVersionOfAPluginPackStillLeadsToTheLastEntry()
    {
        await _context.RulePluginInstaller.InstallAsync(
            Install("1.0.1", pack: PackWith("dnd-2024:item:second-lamp", "dnd-2024:item:first-lamp")), Token);
        await _context.RulePluginInstaller.InstallAsync(
            Install("1.0.2", pack: PackWith("dnd-2024:item:third-lamp", "dnd-2024:item:second-lamp")), Token);
        _context.PublishedStudios.Has("0.10.0", "1.0");
        await _context.FinishMigrationsAsync();
        var character = Finished("dnd-2024:item:first-lamp");

        var (loaded, _) = await _context.CharacterLoader(_engine).LoadForReadAsync(character.Id, _context.Policy, Token);

        Assert.Equal(["1.0.2"], (await _context.RulePlugins.ListAsync(Token)).Select(plugin => plugin.Manifest.Version.Value));
        Assert.Contains("dnd-2024:item:third-lamp", loaded.State, StringComparison.Ordinal);
    }

    private static string PackWith(string entry, string replaced) =>
        Pack.Replace(Token2, entry, StringComparison.Ordinal).Replace(OldToken, replaced, StringComparison.Ordinal);

    private static string State(string entry) =>
        new JsonObject
        {
            ["systemId"] = "dnd-2024",
            ["level"] = 1,
            ["values"] = new JsonObject(),
            ["choices"] = new JsonObject { [$"{entry}#x"] = JsonNode.Parse("""{"options":["1"]}""") },
            ["entries"] = new JsonArray(new JsonObject { ["id"] = entry }),
        }.ToJsonString();

    private static void AssertJson(string expected, string actual) =>
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(expected), JsonNode.Parse(actual)), actual);

    private void Seed(string id, string[]? replaces = null, Instant? removedAt = null, string data = """{"level":0}""") =>
        _context.Compendium.Seed(new CompendiumEntry(
            CompendiumEntryId.From(id),
            [Layer(removedAt: removedAt, data: data) with { Replaces = [.. (replaces ?? []).Select(CompendiumEntryId.From)] }]));

    private async Task<IReadOnlyList<Application.Compendium.CompendiumEntryResponse>> ByIds(params string[] ids) =>
        await new GetCompendiumEntriesQueryHandler(
                _context.CompendiumEntryLookup, _context.EntryReplacementCatalog, _context.SourceAccess, _context.FacetCatalog,
                _context.RarityCatalog)
            .Handle(new GetCompendiumEntriesQuery(ids, "en", _context.SourceAccess.CampaignWithBooks), Token);

    private Task<IReadOnlyList<LootItem>> Loot(string id) =>
        _context.LootReferences.ResolveAsync(_campaign, [], [new LootItemData(EntryId: id)], [], (10, "An NPC"), Token);

    private Article KeepingNpc()
    {
        var npc = ArticleFactory.InCampaign(_campaign, "Captain Vex", ArticleCategory.Person);
        npc.ChangeNpc(
            new NpcDetails(NpcStatblock.OfEntry(CompendiumEntryId.From(Marsh)), []),
            WorldFactory.CreatedAt);
        return npc;
    }

    private Character Draft(string state)
    {
        var character = Character.Start(
            _campaign.Id, _context.SignedIn, RuleSystemCatalog.DnD2024, "create", "class", state, StateVersions.Current,
            WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private Character Finished(string entry = "dnd-2024:class:fighter")
    {
        var character = Draft(State(entry));
        character.SaveDraft("class", State(entry), "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        return character;
    }

    private async Task<string> PatchAsync(Character character, string patch) =>
        (await new ChangeCharacterPlayCommandHandler(
                _context.Characters, _context.CharacterLoader(_engine), _context.CharacterRules, _context.CharacterOptions,
                _context.EntryReplacementCatalog, _context.CharacterCalculator(_engine), _context.CharacterResponses,
                _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterPlayCommand(character.Id, patch), Token)).Play!;
}
