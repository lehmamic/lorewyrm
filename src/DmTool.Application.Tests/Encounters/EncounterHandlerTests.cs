using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Encounters;
using DmTool.Application.Encounters.Commands.ChangeCombatantLoot;
using DmTool.Application.Encounters.Commands.ChangeEncounterCombatants;
using DmTool.Application.Encounters.Commands.ChangeEncounterHazards;
using DmTool.Application.Encounters.Commands.ChangeEncounterParticipants;
using DmTool.Application.Encounters.Commands.CreateEncounter;
using DmTool.Application.Encounters.Commands.DeleteEncounter;
using DmTool.Application.Encounters.Commands.LinkEncounterToScene;
using DmTool.Application.Encounters.Commands.LinkEncounterToSession;
using DmTool.Application.Encounters.Commands.RenameEncounter;
using DmTool.Application.Encounters.Commands.RestoreEncounter;
using DmTool.Application.Encounters.Commands.SetEncounterPlayed;
using DmTool.Application.Encounters.Commands.SetEncounterScene;
using DmTool.Application.Encounters.Commands.SetEncounterScenes;
using DmTool.Application.Encounters.Queries.GetEncounter;
using DmTool.Application.Encounters.Queries.ListCampaignEncounters;
using DmTool.Application.Encounters.Queries.ListNewEncounterParty;
using DmTool.Application.Encounters.Queries.RateEncounters;
using DmTool.Application.Exceptions;
using DmTool.Application.Statblocks;
using DmTool.Domain;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Encounters;

public sealed class EncounterHandlerTests : IAsyncLifetime
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";
    private const string MarshToad = "dnd-2024:monster:marsh-toad";
    private const string TwigSpear = "mausritter:item:twig-spear";

    private const string StatblockPack =
        """{ "entries": [], "statblock": { "entryTypes": ["monster"], "fields": [] }, "hazards": { "entryTypes": ["snare", "monster"] } }""";

    private readonly HandlerContext _context = new();
    private readonly InMemoryEncounterRepository _encounters = new();
    private readonly InMemorySessionRepository _sessions = new();
    private readonly FakeDifficultyEngine _engine = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Campaign _other;
    private readonly Character _mira;
    private readonly Character _tom;

    public EncounterHandlerTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        _other = _context.Has(CampaignFactory.Start(_world, _gameMaster, "Second Table"));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: StatblockPack));
        _context.SignedIn = _gameMaster;
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _mira = Add(CharacterFactory.InCampaign(_campaign.Id, "Mira", level: 3));
        _tom = Add(CharacterFactory.InCampaign(_campaign.Id, "Tom", level: 5, CharacterStatus.Retired));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private EncounterAccess Access => new(_context.Campaigns);

    private EncounterResponses Responses => new(_context.Characters, _context.Articles, _sessions, _context.OpponentNames, _context.Readers);

    private EncounterEditor Editor => new(_encounters, Access, Responses, _context.Clock);

    private EncounterReferences References =>
        new(
            _context.Articles,
            _sessions,
            _context.Statblocks,
            _context.Characters,
            new StatblockRules(_context.RulePluginSelection, _context.CharacterRuleEngine(_engine)),
            _context.UsableEntries,
            _context.LootReferences,
            _context.EntryReplacementCatalog,
            _context.RulePluginSelection);

    public async ValueTask InitializeAsync()
    {
        var import = new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns);
        foreach (var name in new[] { SampleContentPack.Dnd, SampleContentPack.Mausritter })
        {
            var sample = SampleContentPack.Load(name);
            await import.Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
        }
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task HazardsStandBesideTheCombatantsAndStayWhenThoseChange()
    {
        var snare = Snare();
        var created = await CreateAsync(new CreateEncounterCommand(_campaign.Id, "Ambush", Hazards: [Trap(snare, 2)]));
        var id = EncounterId.From(created.Id);
        var hazard = Assert.Single(created.Hazards);
        Assert.Equal(("Pit", snare, 2, "Behind the door", 14, 3), (
            hazard.Name, hazard.EntryId, hazard.Quantity, hazard.Note, hazard.Initiative, hazard.Level));

        var filled = await FillAsync(id, Toads(1));

        Assert.Equal(hazard, Assert.Single(filled.Hazards));
        var changed = await ChangeHazardsAsync(id, Trap(snare, 1) with { Id = HazardId.From(hazard.Id), Note = null });
        Assert.Equal((hazard.Id, 1, null), (changed.Hazards[0].Id, changed.Hazards[0].Quantity, changed.Hazards[0].Note));
        Assert.Single(changed.Combatants);
        Assert.Empty((await ChangeHazardsAsync(id)).Hazards);
    }

    [Fact]
    public async Task HazardsDoNotCountTowardsTheDifficulty()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Toads(2));
        var before = Assert.Single(await RateAsync(id));
        var request = _engine.Requests[^1].GetRawText();

        await ChangeHazardsAsync(id, Trap(Snare(), 3));
        var after = Assert.Single(await RateAsync(id));

        Assert.Equal(JsonSerializer.Serialize(before), JsonSerializer.Serialize(after));
        Assert.Equal(request, _engine.Requests[^1].GetRawText());
    }

    [Fact]
    public async Task RefusesAHazardOfAnotherTypeOrThatDoesNotExist()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:rope:hemp", name: Text("Hemp")));

        var wrong = await Assert.ThrowsAsync<InvalidInputException>(() => ChangeHazardsAsync(id, Trap("dnd-2024:rope:hemp", 1)));
        Assert.Contains("snare", wrong.Message, StringComparison.Ordinal);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ChangeHazardsAsync(id, Trap("dnd-2024:snare:none", 1)));
        await Assert.ThrowsAsync<DomainException>(() => ChangeHazardsAsync(id, Trap(Snare(), 51)));
    }

    [Fact]
    public async Task AHazardWhoseBookIsLockedLaterDoesNotBlockTheOthers()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var toad = Trap(CaveToad, 1) with { Id = HazardId.New() };
        await ChangeHazardsAsync(id, toad);
        _context.SourceAccess.UnlockedBooks.Clear();

        var changed = await ChangeHazardsAsync(id, toad with { Quantity = 2 });

        Assert.Equal(2, Assert.Single(changed.Hazards).Quantity);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ChangeHazardsAsync(id, toad, Trap(Snare(), 1)));
    }

    [Fact]
    public async Task CreatesRenamesDeletesAndRestores()
    {
        var created = await CreateAsync();
        Assert.Equal(("Ambush", true), (created.Title, created.UsesActiveParty));
        Assert.Equal([("Mira", 3, true), ("Tom", 5, false)], created.Party.Select(entry => (entry.Name, entry.Level, entry.TakesPart)));

        var id = EncounterId.From(created.Id);
        await new RenameEncounterCommandHandler(Editor, _context.Policy).Handle(new RenameEncounterCommand(id, "Trap"), Token);
        Assert.Equal("Trap", Assert.Single(await ListAsync()).Title);

        await new DeleteEncounterCommandHandler(_encounters, Access, _context.Policy, _context.Clock)
            .Handle(new DeleteEncounterCommand(id), Token);
        Assert.Empty(await ListAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(id));

        await new RestoreEncounterCommandHandler(_encounters, Access, Responses, _context.Policy, _context.Clock)
            .Handle(new RestoreEncounterCommand(id), Token);
        Assert.Equal("Trap", (await GetAsync(id)).Title);
    }

    [Fact]
    public async Task ANewEncounterIsStoredWithItsOpponentsAndParticipants()
    {
        var guard = Guard();

        var created = await CreateAsync(new CreateEncounterCommand(
            _campaign.Id, "Ambush", [], null, [new CombatantData(null, "Guard", null, guard.Id, null, CombatantSide.Enemy, 2, null)], [_tom.Id]));

        Assert.Equal(2, Assert.Single(created.Combatants).Quantity);
        Assert.False(created.UsesActiveParty);
        Assert.Equal(["Tom"], created.Party.Where(entry => entry.TakesPart).Select(entry => entry.Name));
    }

    [Fact]
    public async Task TheFormOfANewEncounterOffersThePartyToGameMastersOnly()
    {
        Assert.Equal(
            (await CreateAsync()).Party.Select(entry => (entry.Name, entry.Level, entry.TakesPart)),
            (await NewPartyAsync()).Select(entry => (entry.Name, entry.Level, entry.TakesPart)));

        _context.SignedIn = _player;
        await Assert.ThrowsAsync<ResourceNotFoundException>(NewPartyAsync);
    }

    [Fact]
    public async Task ANewEncounterWithAnUnknownParticipantIsNotStored()
    {
        await Assert.ThrowsAnyAsync<Exception>(() =>
            CreateAsync(new CreateEncounterCommand(_campaign.Id, "Ambush", [], null, null, [CharacterId.New()])));

        Assert.Empty(await ListAsync());
    }

    [Fact]
    public async Task PlayersSeeAndChangeNothing()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        _context.SignedIn = _player;

        Assert.Empty(await ListAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(id));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CreateAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => FillAsync(id));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SetPlayedAsync(id, isPlayed: true));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => RateAsync(id));
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () =>
            await new DeleteEncounterCommandHandler(_encounters, Access, _context.Policy, _context.Clock)
                .Handle(new DeleteEncounterCommand(id), Token));
    }

    [Fact]
    public async Task TheGameMasterMarksAnEncounterAsPlayedAndBack()
    {
        var id = EncounterId.From((await CreateAsync()).Id);

        var played = await SetPlayedAsync(id, isPlayed: true);
        Assert.Equal((true, _context.Clock.GetCurrentInstant()), (played.IsPlayed, played.PlayedAt));
        Assert.True(Assert.Single(await ListAsync()).IsPlayed);

        var open = await SetPlayedAsync(id, isPlayed: false);
        Assert.Equal((false, null), (open.IsPlayed, open.PlayedAt));
    }

    [Fact]
    public async Task ThePlayedMarkIsNotOverwrittenUnnoticed()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        _encounters.CompetingChange = stored => stored.Rename("Trap", WorldFactory.CreatedAt);
        Assert.Equal(("Trap", true), ((await SetPlayedAsync(id, isPlayed: true)).Title, _encounters.Stored(id.Value).IsPlayed));

        _encounters.CompetingChange = stored => stored.MarkUnplayed(WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => SetPlayedAsync(id, isPlayed: false));
    }

    [Fact]
    public async Task KeepsCombatantsOfEverySourceWithTheirLoot()
    {
        var guard = Guard();
        var npc = Npc(NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        var id = EncounterId.From((await CreateAsync()).Id);

        var filled = await FillAsync(
            id,
            Entry(quantity: 3) with { Loot = [new LootItemData(EntryId: CaveToad), new LootItemData(Text: "2d6 gold")] },
            Own(guard.Id),
            Person(npc.Id, CombatantSide.Ally));

        Assert.Equal(
            [(CaveToad, null, null, 3), (null, guard.Id.Value, null, 1), (null, null, npc.Id.Value, 1)],
            filled.Combatants.Select(row => (row.EntryId, row.StatblockId, row.NpcId, row.Quantity)));
        Assert.Equal([new LootItemResponse(CaveToad, null), new LootItemResponse(null, "2d6 gold")], filled.Combatants[0].Loot);

        var reordered = await FillAsync(id, [.. filled.Combatants.Reverse().Select(Again)]);
        Assert.Equal(filled.Combatants.Reverse().Select(row => row.Id), reordered.Combatants.Select(row => row.Id));
    }

    [Fact]
    public async Task SaysHowManyCarryALootItemAndKeepsItWhenNothingIsSent()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        LootItemData Gold(int? carriers) => new(Text: "Gold", Carriers: carriers);

        var filled = await FillAsync(id, Entry(quantity: 4) with { Loot = [Gold(2), Gold(null), Gold(3)] });
        Assert.Equal([2, null, 3], filled.Combatants[0].Loot.Select(item => item.Carriers));

        // What an older Studio or an agent sends: no carriers, another order of the other items.
        var kept = await FillAsync(id, Again(filled.Combatants[0]) with
        {
            Loot = [new LootItemData(EntryId: CaveToad), Gold(null), Gold(null), Gold(null), Gold(null)],
        });
        Assert.Equal([null, 2, null, 3, null], kept.Combatants[0].Loot.Select(item => item.Carriers));

        var each = await FillAsync(id, Again(kept.Combatants[0]) with { Loot = [Gold(0), Gold(5)] });
        Assert.Equal([null, 5], each.Combatants[0].Loot.Select(item => item.Carriers));

        var copy = await FillAsync(id, Again(each.Combatants[0]) with { Id = null, Loot = [Gold(null), Gold(null)] });
        Assert.All(copy.Combatants[0].Loot, item => Assert.Null(item.Carriers));
        await Assert.ThrowsAsync<DomainException>(() => FillAsync(id, Entry() with { Loot = [Gold(51)] }));
        await Assert.ThrowsAsync<DomainException>(() => FillAsync(id, Entry() with { Loot = [Gold(-1)] }));
    }

    [Fact]
    public async Task SaysHowManyOfAnEntryACarrierHasAndKeepsItWhenNothingIsSent()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        LootItemData Toad(int? count, int? carriers = null) => new(EntryId: CaveToad, Carriers: carriers, Count: count);

        var filled = await FillAsync(id, Entry(quantity: 4) with { Loot = [Toad(3, carriers: 2), Toad(null)] });
        Assert.Equal([3, 1], filled.Combatants[0].Loot.Select(item => item.Count));

        // What an older Studio or an agent sends: no count.
        var kept = await FillAsync(id, Again(filled.Combatants[0]) with { Loot = [Toad(null), Toad(null), Toad(null)] });
        Assert.Equal([(3, 2), (1, null), (1, null)], kept.Combatants[0].Loot.Select(item => (item.Count, item.Carriers)));

        var changed = await FillAsync(id, Again(kept.Combatants[0]) with { Loot = [Toad(7)] });
        Assert.Equal((7, 2), Assert.Single(changed.Combatants[0].Loot.Select(item => (item.Count, item.Carriers))));

        await Assert.ThrowsAsync<InvalidInputException>(() =>
            FillAsync(id, Entry() with { Loot = [new LootItemData(Text: "Gold", Count: 2)] }));
        await Assert.ThrowsAsync<DomainException>(() => FillAsync(id, Entry() with { Loot = [Toad(0)] }));
        await Assert.ThrowsAsync<DomainException>(() => FillAsync(id, Entry() with { Loot = [Toad(10_001)] }));
    }

    [Fact]
    public async Task RefusesSourcesThatAreNotAvailable()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var foreign = Statblock.Create(_other.Id, "Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt);
        await _context.Statblocks.AddAsync(foreign, Token);
        var place = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));
        var foreignNpc = _context.Articles.Seed(ArticleFactory.InCampaign(_other, "Vex", ArticleCategory.Person));

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => FillAsync(id, Entry("dnd-2024:monster:unknown")));
        await Assert.ThrowsAsync<InvalidInputException>(() => FillAsync(id, Entry("toad")));
        await Assert.ThrowsAsync<InvalidInputException>(() => FillAsync(id, Entry(TwigSpear)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => FillAsync(id, Own(foreign.Id)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => FillAsync(id, Person(place.Id)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => FillAsync(id, Person(foreignNpc.Id)));
        await Assert.ThrowsAsync<InvalidInputException>(() => FillAsync(id, Entry() with { NpcId = place.Id }));
        await Assert.ThrowsAsync<InvalidInputException>(() => FillAsync(id, Entry() with { Loot = [new LootItemData()] }));

        _context.SourceAccess.UnlockedBooks.Clear();
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => FillAsync(id, Entry()));
    }

    [Fact]
    public async Task KeepsKnownReferencesWhenTheyAreNoLongerAvailable()
    {
        var guard = Guard();
        var id = EncounterId.From((await CreateAsync()).Id);
        var filled = await FillAsync(id, Entry() with { Loot = [new LootItemData(EntryId: CaveToad)] }, Own(guard.Id));
        _context.SourceAccess.UnlockedBooks.Clear();
        guard.Delete(WorldFactory.CreatedAt);

        var saved = await FillAsync(id, [.. filled.Combatants.Select(row => Again(row) with { Quantity = 2 })]);

        Assert.All(saved.Combatants, row => Assert.Equal(2, row.Quantity));
    }

    [Fact]
    public async Task ChoosesParticipantsOfTheCampaign()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var stranger = Add(CharacterFactory.InCampaign(_other.Id, "Rik"));

        var chosen = await ChooseAsync(id, [_tom.Id]);
        Assert.False(chosen.UsesActiveParty);
        Assert.Equal([false, true], chosen.Party.Select(character => character.TakesPart));

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ChooseAsync(id, [stranger.Id]));

        _tom.Delete(WorldFactory.CreatedAt);
        Assert.Equal(["Mira"], (await ChooseAsync(id, [_tom.Id, _mira.Id])).Party.Select(character => character.Name));

        Assert.True((await ChooseAsync(id, null)).UsesActiveParty);
    }

    [Fact]
    public async Task LinksASceneAndASessionOfTheCampaign()
    {
        var scene = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "The bridge", ArticleCategory.Scene));
        var session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", null, WorldFactory.CreatedAt));
        var created = await CreateAsync(scene.Id, session.Id);
        var id = EncounterId.From(created.Id);

        Assert.Equal(("The bridge", "Session 1"), (created.Scene?.Name, created.Session?.Name));

        scene.Delete(WorldFactory.CreatedAt);
        Assert.Null((await GetAsync(id)).Scene);
        scene.Restore(WorldFactory.CreatedAt);
        Assert.Equal("The bridge", (await GetAsync(id)).Scene?.Name);

        Assert.Null((await LinkAsync(id, sceneId: null)).Scene);
        Assert.Null((await LinkAsync(id, sessionId: null)).Session);
    }

    [Fact]
    public async Task RefusesASceneOrSessionOfAnotherCampaign()
    {
        var scene = _context.Articles.Seed(ArticleFactory.InCampaign(_other, "The bridge", ArticleCategory.Scene));
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));
        var session = _sessions.Seed(Session.Create(_other.Id, "Session 1", null, WorldFactory.CreatedAt));
        var id = EncounterId.From((await CreateAsync()).Id);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => CreateAsync(scene.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => CreateAsync(sessionId: session.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => LinkAsync(id, scene.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => LinkAsync(id, plot.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => LinkAsync(id, session.Id));
    }

    [Fact]
    public async Task AnEncounterBelongsToSeveralScenes()
    {
        var (bridge, cellar) = (Scene("The bridge"), Scene("The cellar"));
        var id = EncounterId.From((await CreateAsync(bridge.Id)).Id);

        await AssignAsync(id, cellar.Id, isAssigned: true);
        var assigned = await AssignAsync(id, cellar.Id, isAssigned: true);

        Assert.Equal(["The bridge", "The cellar"], assigned.Scenes.Select(scene => scene.Name));
        Assert.Equal("The bridge", assigned.Scene?.Name);

        bridge.Delete(WorldFactory.CreatedAt);
        var hidden = await GetAsync(id);

        Assert.Equal(["The cellar"], hidden.Scenes.Select(scene => scene.Name));
        Assert.Equal("The cellar", hidden.Scene?.Name);
        Assert.Empty((await AssignAsync(id, cellar.Id, isAssigned: false)).Scenes);
    }

    [Fact]
    public async Task ASceneIsAddedOnTopOfAConcurrentChange()
    {
        var (bridge, cellar) = (Scene("The bridge"), Scene("The cellar"));
        var id = EncounterId.From((await CreateAsync()).Id);
        _encounters.CompetingChange = stored => stored.AssignScene(bridge.Id, WorldFactory.CreatedAt);

        var assigned = await AssignAsync(id, cellar.Id, isAssigned: true);

        Assert.Equal(["The bridge", "The cellar"], assigned.Scenes.Select(scene => scene.Name));
    }

    [Fact]
    public async Task ReplacingTheScenesKeepsADeletedOne()
    {
        var (bridge, cellar, attic) = (Scene("The bridge"), Scene("The cellar"), Scene("The attic"));
        var id = EncounterId.From((await CreateAsync(bridge.Id)).Id);
        await AssignAsync(id, cellar.Id, isAssigned: true);
        bridge.Delete(WorldFactory.CreatedAt);

        var replaced = await ReplaceScenesAsync(id, attic.Id);
        bridge.Restore(WorldFactory.CreatedAt);

        Assert.Equal(["The attic"], replaced.Scenes.Select(scene => scene.Name));
        Assert.Equal(["The attic", "The bridge"], (await GetAsync(id)).Scenes.Select(scene => scene.Name));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ReplaceScenesAsync(id, ArticleId.New()));
    }

    [Fact]
    public async Task LinkingASceneSwapsOnlyTheSceneThatAnOlderClientShows()
    {
        var (bridge, cellar, attic) = (Scene("The bridge"), Scene("The cellar"), Scene("The attic"));
        var id = EncounterId.From((await CreateAsync(bridge.Id)).Id);
        await AssignAsync(id, cellar.Id, isAssigned: true);
        bridge.Delete(WorldFactory.CreatedAt);

        var swapped = await LinkAsync(id, attic.Id);

        Assert.Equal(["The attic"], swapped.Scenes.Select(scene => scene.Name));
        Assert.Empty((await LinkAsync(id, sceneId: null)).Scenes);
        bridge.Restore(WorldFactory.CreatedAt);
        Assert.Equal(["The bridge"], (await GetAsync(id)).Scenes.Select(scene => scene.Name));
    }

    [Fact]
    public async Task OnlyAGameMasterChangesScenesAndOnlyToScenesOfTheCampaign()
    {
        var scene = Scene("The bridge");
        var foreign = _context.Articles.Seed(ArticleFactory.InCampaign(_other, "Elsewhere", ArticleCategory.Scene));
        var id = EncounterId.From((await CreateAsync()).Id);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AssignAsync(id, foreign.Id, isAssigned: true));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => ReplaceScenesAsync(id, foreign.Id));
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AssignAsync(id, scene.Id, isAssigned: true));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ReplaceScenesAsync(id, scene.Id));
    }

    [Fact]
    public async Task ReappliesAfterAChangeElsewhereButNeverOverwritesTheSamePart()
    {
        var id = EncounterId.From((await CreateAsync()).Id);

        _encounters.CompetingChange = stored => stored.Rename("Trap", WorldFactory.CreatedAt);
        var filled = await FillAsync(id, Entry());
        Assert.Equal(("Trap", 1), (filled.Title, filled.Combatants.Count));

        _encounters.CompetingChange = stored => stored.ChangeCombatants([], WorldFactory.CreatedAt);
        await Assert.ThrowsAsync<ConcurrentChangeException>(() => FillAsync(id, Entry(quantity: 4)));
    }

    [Fact]
    public async Task RatesTheOpponentsAgainstTheLevelsOfTheParticipants()
    {
        var npc = Npc(NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Entry(quantity: 3), Own(Guard().Id), Person(npc.Id), Entry() with { Side = CombatantSide.Ally });
        await ChooseAsync(id, [_mira.Id, _tom.Id]);

        var rating = Assert.Single(await RateAsync(id));

        Assert.Equal(("low", 100), (rating.Difficulty?.Rating, rating.Difficulty?.Value));
        Assert.Null(rating.Issue);
        var request = Assert.Single(_engine.Requests);
        Assert.Equal([3, 5], request.GetProperty("party").EnumerateArray().Select(member => member.GetProperty("level").GetInt32()));
        Assert.Equal([3, 1, 1], request.GetProperty("opponents").EnumerateArray().Select(opponent => opponent.GetProperty("quantity").GetInt32()));
        Assert.Equal("2", request.GetProperty("opponents")[1].GetProperty("data").GetProperty("cr").GetString());
        Assert.Equal(CaveToad, request.GetProperty("opponents")[2].GetProperty("entry").GetString());
    }

    [Fact]
    public async Task NamesTheReasonWhenAnEncounterCannotBeRated()
    {
        var guard = Guard();
        var empty = EncounterId.From((await CreateAsync()).Id);
        var deleted = EncounterId.From((await CreateAsync()).Id);
        var withoutStatblock = EncounterId.From((await CreateAsync()).Id);
        var fine = EncounterId.From((await CreateAsync()).Id);
        await ChooseAsync(empty, []);
        await FillAsync(deleted, Own(guard.Id));
        await FillAsync(withoutStatblock, Person(Npc(null).Id));
        guard.Delete(WorldFactory.CreatedAt);

        var ratings = (await RateAsync(empty, deleted, withoutStatblock, fine)).ToDictionary(rating => rating.EncounterId);

        Assert.Equal(EncounterRatingIssue.NoParticipants, ratings[empty.Value].Issue);
        Assert.Equal(EncounterRatingIssue.OpponentNotAvailable, ratings[deleted.Value].Issue);
        Assert.Equal(["Guard"], ratings[deleted.Value].Opponents);
        Assert.Equal(EncounterRatingIssue.OpponentWithoutStatblock, ratings[withoutStatblock.Value].Issue);
        Assert.Equal(["Vex"], ratings[withoutStatblock.Value].Opponents);
        Assert.NotNull(ratings[fine.Value].Difficulty);
    }

    [Fact]
    public async Task AnEntryOfALockedBookIsNotRated()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Entry());
        _context.SourceAccess.UnlockedBooks.Clear();

        Assert.Equal(EncounterRatingIssue.OpponentNotAvailable, Assert.Single(await RateAsync(id)).Issue);
    }

    [Theory]
    [InlineData(RuleEngineFailure.UnsupportedOperation, EncounterRatingIssue.NotSupported)]
    [InlineData(RuleEngineFailure.ScriptError, EncounterRatingIssue.NotRatable)]
    public async Task ABrokenEncounterDoesNotBreakTheOthers(RuleEngineFailure failure, EncounterRatingIssue issue)
    {
        var broken = EncounterId.From((await CreateAsync()).Id);
        var fine = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(broken, Entry());
        _engine.FailureWithOpponents = failure;

        var ratings = (await RateAsync(broken, fine)).ToDictionary(rating => rating.EncounterId);

        Assert.Equal(issue, ratings[broken.Value].Issue);
        Assert.NotNull(ratings[fine.Value].Difficulty);
    }

    [Theory]
    [InlineData("Cave Toad", "Marsh Toad")]
    [InlineData("Höhlenkröte", "Sumpfkröte")]
    [InlineData("Old Croaker", "Old Croaker")]
    public async Task ARenamedOpponentShowsTheNewNameUnlessSomebodyChoseOne(string stored, string shown)
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Entry() with { Name = stored });
        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad", "Sumpfkröte"));

        Assert.Equal(shown, Assert.Single((await GetAsync(id)).Combatants).Name);
        Assert.Equal(shown, Assert.Single(Assert.Single(await ListAsync()).Combatants).Name);
        Assert.Equal(stored, Assert.Single(_encounters.Stored(id.Value).Combatants).Name);

        await FillAsync(id, Entry(MarshToad) with { Name = stored });
        Assert.Equal(shown, Assert.Single((await GetAsync(id)).Combatants).Name);
    }

    [Fact]
    public async Task ARenamedOpponentFollowsAChainAndFallsBackToTheUsualLanguage()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Entry() with { Name = "Höhlenkröte" });
        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad", "Sumpfkröte"));
        _context.Compendium.Rename(MarshToad, "dnd-2024:monster:bog-toad", Text("Bog Toad"));

        Assert.Equal("Bog Toad", Assert.Single((await GetAsync(id)).Combatants).Name);
    }

    [Fact]
    public async Task AnOpponentWhoseFormerEntryIsStillInAnotherPackKeepsItsName()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Entry());
        var toad = _context.Compendium.All.Single(entry => entry.Id.Value == CaveToad);
        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad"));
        _context.Compendium.Seed(toad);

        Assert.Equal("Cave Toad", Assert.Single((await GetAsync(id)).Combatants).Name);
    }

    [Fact]
    public async Task TheRatingNamesARenamedOpponentLikeTheEncounter()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        await FillAsync(id, Entry());
        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad"));
        _context.SourceAccess.UnlockedBooks.Clear();

        var rating = Assert.Single(await RateAsync(id));

        Assert.Equal(EncounterRatingIssue.OpponentNotAvailable, rating.Issue);
        Assert.Equal(["Marsh Toad"], rating.Opponents);
    }

    [Fact]
    public async Task NamesAreReadInOneBatchAndOnlyWhenAnEntryWasReplaced()
    {
        for (var index = 0; index < 3; index++)
        {
            await FillAsync(EncounterId.From((await CreateAsync()).Id), Entry(), Entry());
        }

        var before = _context.Compendium.FindCount;
        await ListAsync();
        Assert.Equal(before, _context.Compendium.FindCount);

        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad"));
        await ListAsync();
        Assert.Equal(before + 1, _context.Compendium.FindCount);
    }

    private static CombatantData Entry(string entryId = CaveToad, int quantity = 1) =>
        new(null, "Cave Toad", entryId, null, null, CombatantSide.Enemy, quantity, null);

    private static CombatantData Own(StatblockId id) => new(null, "Guard", null, id, null, CombatantSide.Enemy, 1, null);

    private static CombatantData Person(ArticleId id, CombatantSide side = CombatantSide.Enemy) =>
        new(null, "Vex", null, null, id, side, 1, null);

    private static CombatantData Again(CombatantResponse row) =>
        new(
            CombatantId.From(row.Id),
            row.Name,
            row.EntryId,
            row.StatblockId is { } statblockId ? StatblockId.From(statblockId) : null,
            row.NpcId is { } npcId ? ArticleId.From(npcId) : null,
            row.Side,
            row.Quantity,
            [.. row.Loot.Select(item => new LootItemData(item.EntryId, item.Text, Count: item.Count))]);

    [Fact]
    public async Task AnNpcThatAccompaniesTheGroupLeavesItsPlaceUntilItReturns()
    {
        var npc = Npc(null);
        var vex = Character.StartForNpc(
            npc.Id, _campaign.Id, _campaign.RuleSystemId, "Vex", "create", "class", "{}", StateVersions.Current, WorldFactory.CreatedAt);
        vex.CompleteWorkflow(WorldFactory.CreatedAt);
        Add(vex);
        var id = EncounterId.From((await CreateAsync()).Id);
        CombatantData asOpponent = new(null, "Vex", null, null, npc.Id, CombatantSide.Enemy, 1, null);
        CombatantData toads = new(null, "Cave Toad", CaveToad, null, null, CombatantSide.Enemy, 2, null);
        await FillAsync(id, asOpponent, toads);

        vex.JoinGroup(null, WorldFactory.CreatedAt);

        var without = await GetAsync(id);
        Assert.Equal(["Cave Toad"], without.Combatants.Select(combatant => combatant.Name));
        Assert.Contains(vex.Id.Value, without.Party.Select(member => member.CharacterId));
        Assert.Equal(["Cave Toad"], (await FillAsync(id, toads)).Combatants.Select(combatant => combatant.Name));
        await Assert.ThrowsAsync<InvalidInputException>(async () =>
            await FillAsync(EncounterId.From((await CreateAsync()).Id), asOpponent));

        vex.ReturnToNpc(_gameMaster, WorldFactory.CreatedAt);

        var back = await GetAsync(id);
        Assert.Equal(["Vex", "Cave Toad"], back.Combatants.Select(combatant => combatant.Name));
        Assert.DoesNotContain(vex.Id.Value, back.Party.Select(member => member.CharacterId));
    }

    [Fact]
    public async Task ChangesTheLootOfOneCombatantRelativeToWhatIsSaved()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var filled = await FillAsync(
            id,
            Entry(quantity: 4) with
            {
                Loot = [new LootItemData(Text: "Gold", Carriers: 2), new LootItemData(Text: "Gold"), new LootItemData(EntryId: CaveToad, Count: 3)],
            },
            Entry() with { Loot = [new LootItemData(Text: "Gold")] });
        var row = CombatantId.From(filled.Combatants[0].Id);

        var changed = await LootAsync(
            id,
            row,
            add: [new LootItemData(EntryId: CaveToad), new LootItemData(Text: "Ring", Carriers: 0)],
            remove: [new LootItemData(Text: "Gold"), new LootItemData(Text: "Gone"), new LootItemData(EntryId: CaveToad)]);

        Assert.Equal(
            [(null, "Gold", 2, 1), (CaveToad, null, null, 3), (CaveToad, null, null, 1), (null, "Ring", null, 1)],
            changed.Combatants[0].Loot.Select(item => (item.EntryId, item.Text, item.Carriers, item.Count)));
        Assert.Equal(["Gold"], changed.Combatants[1].Loot.Select(item => item.Text));
    }

    [Fact]
    public async Task KeepsLootThatSomeoneElseAddedMeanwhile()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var row = CombatantId.From((await FillAsync(id, Entry())).Combatants[0].Id);
        _encounters.CompetingChange = stored => stored.ChangeCombatants(
            [stored.Combatants[0].WithChangedLoot([], [new CombatantLoot(LootItem.OfText("Ring"))], entry => entry)],
            WorldFactory.CreatedAt);

        var changed = await LootAsync(id, row, add: [new LootItemData(Text: "Gold")]);

        Assert.Equal(["Ring", "Gold"], changed.Combatants[0].Loot.Select(item => item.Text));
    }

    [Fact]
    public async Task RefusesLootOfALockedEntryAndAnUnknownCombatant()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var row = CombatantId.From((await FillAsync(id, Own(Guard().Id))).Combatants[0].Id);
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<ReferenceNotFoundException>(
            () => LootAsync(id, row, add: [new LootItemData(EntryId: CaveToad)]));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(
            () => LootAsync(id, CombatantId.New(), add: [new LootItemData(Text: "Gold")]));
        Assert.Empty((await GetAsync(id)).Combatants[0].Loot);
    }

    [Fact]
    public async Task APlayerChangesNoLoot()
    {
        var id = EncounterId.From((await CreateAsync()).Id);
        var row = CombatantId.From((await FillAsync(id, Entry())).Combatants[0].Id);
        _context.SignedIn = _player;

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => LootAsync(id, row, add: [new LootItemData(Text: "Gold")]));
    }

    private async Task<EncounterResponse> LootAsync(
        EncounterId id, CombatantId combatant, IReadOnlyList<LootItemData>? add = null, IReadOnlyList<LootItemData>? remove = null) =>
        await new ChangeCombatantLootCommandHandler(Editor, _context.LootReferences, _context.Policy)
            .Handle(new ChangeCombatantLootCommand(id, combatant, add ?? [], remove ?? []), Token);

    private Character Add(Character character)
    {
        _context.Characters.AddAsync(character, CancellationToken.None);
        return character;
    }

    private Statblock Guard()
    {
        var guard = Statblock.Create(_campaign.Id, "Guard", """{"cr":"2"}""", null, StateVersions.Current, WorldFactory.CreatedAt);
        _context.Statblocks.AddAsync(guard, CancellationToken.None);
        return guard;
    }

    private Article Npc(NpcStatblock? statblock)
    {
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Vex", ArticleCategory.Person));
        npc.ChangeNpc(new NpcDetails(statblock, []), WorldFactory.CreatedAt);
        return npc;
    }

    private async Task<EncounterResponse> SetPlayedAsync(EncounterId id, bool isPlayed) =>
        await new SetEncounterPlayedCommandHandler(Editor, _context.Policy)
            .Handle(new SetEncounterPlayedCommand(id, isPlayed), Token);

    private Article Scene(string name) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, ArticleCategory.Scene));

    private async Task<EncounterResponse> AssignAsync(EncounterId id, ArticleId sceneId, bool isAssigned) =>
        await new SetEncounterSceneCommandHandler(Editor, References, _context.Policy)
            .Handle(new SetEncounterSceneCommand(id, sceneId, isAssigned), Token);

    private async Task<EncounterResponse> ReplaceScenesAsync(EncounterId id, params ArticleId[] sceneIds) =>
        await new SetEncounterScenesCommandHandler(Editor, References, _context.Policy)
            .Handle(new SetEncounterScenesCommand(id, sceneIds), Token);

    private async Task<EncounterResponse> CreateAsync(ArticleId? sceneId = null, SessionId? sessionId = null) =>
        await CreateAsync(new CreateEncounterCommand(_campaign.Id, "Ambush", sceneId is { } scene ? [scene] : [], sessionId));

    private async Task<EncounterResponse> CreateAsync(CreateEncounterCommand command) =>
        await new CreateEncounterCommandHandler(_encounters, Access, References, Responses, _context.Policy, _context.Clock)
            .Handle(command, Token);

    private async Task<IReadOnlyList<EncounterCharacterResponse>> NewPartyAsync() =>
        await new ListNewEncounterPartyQueryHandler(Access, _context.Characters, _context.Policy)
            .Handle(new ListNewEncounterPartyQuery(_campaign.Id), Token);

    private async Task<EncounterResponse> FillAsync(EncounterId id, params CombatantData[] combatants) =>
        await new ChangeEncounterCombatantsCommandHandler(Editor, References, _context.Characters, _context.Policy)
            .Handle(new ChangeEncounterCombatantsCommand(id, combatants), Token);

    private string Snare()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:snare:pit", name: Text("Pit")));
        return "dnd-2024:snare:pit";
    }

    private static HazardData Trap(string entryId, int quantity) =>
        new(null, "Pit", entryId, quantity, "Behind the door", 14, 3);

    private static CombatantData Toads(int quantity) =>
        new(null, "Cave Toad", CaveToad, null, null, CombatantSide.Enemy, quantity, null);

    private async Task<EncounterResponse> ChangeHazardsAsync(EncounterId id, params HazardData[] hazards) =>
        await new ChangeEncounterHazardsCommandHandler(Editor, References, _context.Policy)
            .Handle(new ChangeEncounterHazardsCommand(id, hazards), Token);

    private async Task<EncounterResponse> ChooseAsync(EncounterId id, IReadOnlyList<CharacterId>? participants) =>
        await new ChangeEncounterParticipantsCommandHandler(Editor, References, _context.Policy)
            .Handle(new ChangeEncounterParticipantsCommand(id, participants), Token);

    private async Task<EncounterResponse> LinkAsync(EncounterId id, ArticleId? sceneId) =>
        await new LinkEncounterToSceneCommandHandler(Editor, References, _context.Policy)
            .Handle(new LinkEncounterToSceneCommand(id, sceneId), Token);

    private async Task<EncounterResponse> LinkAsync(EncounterId id, SessionId? sessionId) =>
        await new LinkEncounterToSessionCommandHandler(Editor, References, _context.Policy)
            .Handle(new LinkEncounterToSessionCommand(id, sessionId), Token);

    private async Task<EncounterResponse> GetAsync(EncounterId id) =>
        await new GetEncounterQueryHandler(_encounters, Access, Responses, _context.Policy)
            .Handle(new GetEncounterQuery(id), Token);

    private async Task<IReadOnlyList<EncounterResponse>> ListAsync() =>
        await new ListCampaignEncountersQueryHandler(_context.Campaigns, _encounters, Responses, _context.Policy)
            .Handle(new ListCampaignEncountersQuery(_campaign.Id), Token);

    private async Task<IReadOnlyList<EncounterRatingResponse>> RateAsync(params EncounterId[] ids) =>
        await new RateEncountersQueryHandler(
                _encounters,
                _context.Characters,
                _context.RulePluginSelection,
                Access,
                new CombatantSourceLoader(_context.Articles, _context.OpponentLoader(_engine)),
                _context.OpponentNames,
                _context.CharacterRuleEngine(_engine),
                _context.Policy,
                NullLogger<RateEncountersQueryHandler>.Instance)
            .Handle(new RateEncountersQuery(ids), Token);
}
