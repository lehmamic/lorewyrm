using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.SetNpcStatblock;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Encounters;
using DmTool.Application.Exceptions;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.AddSessionFighters;
using DmTool.Application.Sessions.Commands.MarkSessionFightLoot;
using DmTool.Application.Sessions.Commands.ChangeSessionFight;
using DmTool.Application.Sessions.Commands.ChangeSessionNotes;
using DmTool.Application.Sessions.Commands.ChangeSessionPath;
using DmTool.Application.Sessions.Commands.EndSessionFight;
using DmTool.Application.Sessions.Commands.ReopenSessionFight;
using DmTool.Application.Sessions.Commands.SetSessionCharacterPresence;
using DmTool.Application.Sessions.Commands.SetSessionNpc;
using DmTool.Application.Sessions.Commands.StartSessionFight;
using DmTool.Application.Sessions.Queries.GetSession;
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
using Mediator;
using Microsoft.Extensions.Logging.Abstractions;
using NodaTime;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Sessions;

public sealed class SessionRunHandlerTests : IAsyncLifetime
{
    private const string CaveToad = "dnd-2024:monster:cave-toad";

    private const string MarshToad = "dnd-2024:monster:marsh-toad";

    private const string InitiativePack =
        """
        {
          "entries": [],
          "statblock": { "entryTypes": ["monster"], "fields": [] },
          "hazards": { "entryTypes": ["snare", "weather"], "hitPoints": "frame.hitPoints" },
          "initiative": { "dice": "1d20", "value": "initiative", "hitPoints": "hitPoints", "roll": "initiative" }
        }
        """;

    private readonly HandlerContext _context = new();
    private readonly InMemorySessionRepository _sessions = new();
    private readonly InMemoryEncounterRepository _encounters = new();
    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();
    private readonly UserId _host;
    private readonly UserId _player;
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Session _session;
    private int _hazards;

    public SessionRunHandlerTests()
    {
        _host = _context.SignedIn;
        _player = _context.Has(new UserFaker().Generate()).Id;
        _world = _context.Has(WorldFactory.Own(_host));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_world, _host), CampaignMembers.StartedBy(_host).With(_player, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: InitiativePack));
        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _session = _sessions.Seed(Session.Create(_campaign.Id, "Session 1", null, WorldFactory.CreatedAt));
        Answer(PluginOperation.ReadStatblock, "{}");
        Answer(PluginOperation.Hazard, "{}");
        Answer(
            PluginOperation.DescribeStatblock,
            """{"summary":"CR 1","facts":[],"scores":[],"sections":[],"values":{"initiative":2,"hitPoints":18}}""");
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private SessionEditor Editor => _context.SessionEditor(_sessions);

    private SessionResponses Responses => _context.SessionResponses;

    private CurrentConditions Conditions => new(_context.EntryReplacementCatalog, _context.RulePluginSelection);

    private NpcFightVitals FightVitals => new(_context.Articles);

    private SessionFight Fight => Assert.Single(_sessions.Stored(_session.Id).Run.Value.Fights);

    private IEnumerable<string> PartyNames(EncounterId id) =>
        _sessions.Stored(_session.Id).Run.Value.FindFight(id)!.Fighters
            .Where(fighter => fighter.CharacterId is not null).Select(fighter => fighter.Name);

    public async ValueTask InitializeAsync()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(sample.Pack, sample.Images), Token);
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task OnlyTheGameMasterRunsTheSession()
    {
        var encounter = Ambush();
        await NotesAsync("The baron lies");
        await StartAsync(encounter.Id);
        Assert.Equal("The baron lies", (await GetAsync()).Run!.Notes);

        _context.SignedIn = _player;

        Assert.Null((await GetAsync()).Run);
        foreach (var command in Commands(encounter.Id))
        {
            await Assert.ThrowsAsync<AccessDeniedException>(command);
        }

        _context.SignedIn = UserId.New();
        foreach (var command in Commands(encounter.Id))
        {
            await Assert.ThrowsAsync<ResourceNotFoundException>(command);
        }
    }

    [Fact]
    public async Task HazardsJoinTheFightWithHitPointsAndTheirFixedInitiative()
    {
        Add(CharacterFactory.InCampaign(_campaign.Id, "Mira", level: 6));
        var engine = Hazard("snare", quantity: 2, initiative: 20);
        var weather = Hazard("weather", data: """{"frame":{}}""");

        var started = await StartAsync(Trapped(engine, weather).Id);

        var fighters = Assert.Single(started.Run!.Fights).Fighters.Where(fighter => fighter.HazardId is not null).ToList();
        Assert.Equal(
            [
                ("snare", 1, FighterSide.Enemy, (int?)20, (int?)40, (Guid?)engine.Id.Value, engine.EntryId.Value),
                ("snare", 2, FighterSide.Enemy, 20, 40, engine.Id.Value, engine.EntryId.Value),
                ("weather", 1, FighterSide.Enemy, null, null, weather.Id.Value, weather.EntryId.Value),
            ],
            fighters.Select(fighter => (
                fighter.Name, fighter.Number, fighter.Side, fighter.Initiative, fighter.MaximumHitPoints, fighter.HazardId,
                fighter.EntryId!)));
    }

    [Fact]
    public async Task TheHookSettlesTheHitPointsForTheLevelsInTheFight()
    {
        var mira = Add(CharacterFactory.InCampaign(_campaign.Id, "Mira", level: 6));
        Answer(PluginOperation.Hazard, """{"data":{"frame":{"hitPoints":55}}}""");
        var encounter = Trapped();
        await StartAsync(encounter.Id);
        var engine = Hazard("snare", level: 5);
        Retrap(encounter, engine);

        var added = await AddHazardsAsync(encounter.Id, engine.Id);

        Assert.Equal(55, Assert.Single(added.Run!.Fights).Fighters.Single(fighter => fighter.HazardId is not null).MaximumHitPoints);
        var request = _engine.ReceivedCalls()
            .Select(call => call.GetArguments())
            .Where(arguments => arguments is [_, _, PluginOperation.Hazard, ..])
            .Select(arguments => (JsonElement)arguments[3]!)
            .Last();
        Assert.Equal((5, 6), (
            request.GetProperty("level").GetInt32(), request.GetProperty("party")[0].GetProperty("level").GetInt32()));
        Assert.Contains(mira.Id.Value, added.Run.Fights[0].Fighters.Select(fighter => fighter.CharacterId ?? Guid.Empty));
    }

    [Fact]
    public async Task AHazardWhoseHookFailsHasTheHitPointsOfItsEntry()
    {
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.Hazard,
                Arg.Any<JsonElement>(), Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(call => new RuleEngineException(
                RuleEngineFailure.ScriptError, call.Arg<RulePluginScript>(), PluginOperation.Hazard, "boom"));

        var started = await StartAsync(Trapped(Hazard("snare")).Id);

        Assert.Equal(40, Assert.Single(Assert.Single(started.Run!.Fights).Fighters).MaximumHitPoints);
    }

    [Fact]
    public async Task AWaitingHazardPassesItsTurnOnAndBlocksNone()
    {
        Add(CharacterFactory.InCampaign(_campaign.Id, "Mira"));
        var id = Trapped(Hazard("snare")).Id;
        await StartAsync(id);
        var hazard = Fight.Fighters.Single(fighter => fighter.HazardId is not null);
        var mira = Fight.Fighters.Single(fighter => fighter.CharacterId is not null);
        Task<SessionResponse> Run(FighterId? active, bool isMiraOut = false, int? initiative = null) =>
            HandleAsync(
                new ChangeSessionFightCommandHandler(Editor, Conditions, FightVitals, _context.Policy),
                new ChangeSessionFightCommand(
                    _session.Id,
                    id,
                    1,
                    active,
                    [
                        new FighterData(mira.Id, 10, null, 0, [], isMiraOut),
                        new FighterData(hazard.Id, initiative, hazard.MaximumHitPoints, 0, [], IsOut: false),
                    ]));

        await Run(hazard.Id);
        Assert.Equal((1, mira.Id), (Fight.Round, Fight.ActiveFighterId!.Value));
        await Run(hazard.Id);
        Assert.Equal((2, mira.Id), (Fight.Round, Fight.ActiveFighterId!.Value));
        await Run(mira.Id);
        await Run(null, isMiraOut: true);
        await Run(hazard.Id, isMiraOut: true, initiative: 15);
        await Assert.ThrowsAsync<DomainException>(() => Run(null, isMiraOut: true, initiative: 15));
        Assert.Equal(15, Fight.Fighters.Single(fighter => fighter.HazardId is not null).Initiative);
    }

    [Fact]
    public async Task StartingAgainOrWithASelectionBringsEveryHazardOnce()
    {
        var id = Trapped(Hazard("snare", quantity: 2)).Id;

        await StartAsync(id);
        await StartAsync(id);
        Assert.Equal(2, Fight.Fighters.Count);

        await EndAsync(id);
        await StartAsync(id, Selection());
        Assert.Equal(2, Fight.Fighters.Count);
    }

    [Fact]
    public async Task AHazardAddedLaterJoinsAndARemovedOneComesBack()
    {
        var encounter = Trapped();
        await StartAsync(encounter.Id);
        var engine = Hazard("snare", quantity: 2, initiative: 12);
        Retrap(encounter, engine);

        await AddHazardsAsync(encounter.Id, engine.Id);
        await AddHazardsAsync(encounter.Id, engine.Id);
        Assert.Equal([(1, (int?)12), (2, 12)], Fight.Fighters.Select(fighter => (fighter.Number, fighter.Initiative)));

        var removed = Fight.Fighters[0].Id;
        await RemoveAsync(encounter.Id, [], removed);
        await AddHazardsAsync(encounter.Id, engine.Id);

        Assert.Equal([2, 1], Fight.Fighters.Select(fighter => fighter.Number));
        Assert.Empty(Fight.Removed);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddHazardsAsync(encounter.Id, HazardId.New()));
    }

    [Fact]
    public async Task OnlyAsManyRemovedCopiesOfAHazardComeBackAsTheEncounterStillHas()
    {
        var engine = Hazard("snare", quantity: 3);
        var encounter = Trapped(engine);
        await StartAsync(encounter.Id);
        await RemoveAsync(encounter.Id, [], [.. Fight.Fighters.Select(fighter => fighter.Id)]);
        Retrap(encounter, new EncounterHazard(engine.Id, engine.Name, engine.EntryId, 1, null, null, null));

        await AddHazardsAsync(encounter.Id, engine.Id);

        Assert.Single(Fight.Fighters);
        Assert.Equal(2, Fight.Removed.Count);
    }

    [Fact]
    public async Task ThePathKeepsItsStepsEvenWhenASceneIsDeleted()
    {
        var tavern = Scene("Tavern");
        var crypt = Scene("Crypt");
        var first = (await PathAsync(New(tavern.Id), new PathStepData(null, null, "They bribed the guard"))).Run!.Path;
        _context.Clock.Advance(Duration.FromMinutes(10));
        tavern.Delete(WorldFactory.CreatedAt);

        var second = (await PathAsync([.. first.Select(Known), New(crypt.Id)])).Run!.Path;

        Assert.Equal(first.Select(step => (step.Id, step.At)), second.Take(2).Select(step => (step.Id, step.At)));
        Assert.Equal(("Tavern", false), (second[0].SceneName, second[0].IsSceneAvailable));
        Assert.Equal("They bribed the guard", second[1].Note);
        Assert.Equal(("Crypt", true), (second[2].SceneName, second[2].IsSceneAvailable));
        Assert.True(second[2].At > second[1].At);
    }

    [Fact]
    public async Task ThePathTakesOnlyScenesOfTheCampaign()
    {
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));
        var foreign = _context.Articles.Seed(
            ArticleFactory.InCampaign(CampaignFactory.Start(_world, _host), "Elsewhere", ArticleCategory.Scene));

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => PathAsync(New(plot.Id)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => PathAsync(New(foreign.Id)));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => PathAsync(New(ArticleId.New())));
    }

    [Fact]
    public async Task AVoteInBetweenDoesNotBreakASave()
    {
        _session.OpenPoll([new LocalDateTime(2026, 12, 4, 19, 0)], WorldFactory.CreatedAt);
        _sessions.Seed(_session);
        _sessions.CompetingChange = stored =>
            stored.Vote(stored.Proposals[0].Id, _player, DateVote.Yes, WorldFactory.CreatedAt);

        await NotesAsync("Live");

        var saved = _sessions.Stored(_session.Id);
        Assert.Equal(("Live", DateVote.Yes), (saved.Run.Value.Notes, saved.Proposals[0].Votes[_player]));
    }

    [Fact]
    public async Task TwoTabsDoNotOverwriteTheSameFightUnnoticed()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        _sessions.CompetingChange = stored => stored.EndFight(encounter.Id, WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => ChangeAsync(encounter.Id));
    }

    [Fact]
    public async Task StartingAFightExpandsTheRowsAndReadsTheirValues()
    {
        var guard = Statblock.Create(_campaign.Id, "Guard", "{}", null, StateVersions.Current, WorldFactory.CreatedAt);
        await _context.Statblocks.AddAsync(guard, Token);
        var vex = Npc("Vex", null);
        var sheet = Add(SheetOf(vex, """{"values":{"initiative":5}}"""));
        vex.ChangeNpc(
            new NpcDetails(NpcStatblock.OfCharacter(sheet.Id), []), WorldFactory.CreatedAt);
        Add(Calculated("Mira", """{"values":{"initiative":3},"resources":{"hitPoints":{"max":24}}}"""));
        var encounter = Ambush(
            Row("Cave Toad", CombatantSource.OfEntry(CompendiumEntryId.From(CaveToad)), 2),
            Row("Guard", CombatantSource.OfStatblock(guard.Id)),
            Row("Vex", CombatantSource.OfNpc(vex.Id)),
            Row("Ulm", CombatantSource.OfNpc(Npc("Ulm", null).Id)));

        var fight = Assert.Single((await StartAsync(encounter.Id)).Run!.Fights);

        Assert.Equal(
            [("Mira", 1, 3, null), ("Cave Toad", 1, 2, 18), ("Cave Toad", 2, 2, 18), ("Guard", 1, 2, 18), ("Vex", 1, 5, null), ("Ulm", 1, null, null)],
            fight.Fighters.Select(fighter =>
                (fighter.Name, fighter.Number, fighter.InitiativeBonus, fighter.MaximumHitPoints)));
        Assert.Equal(sheet.Id.Value, fight.Fighters[4].CharacterId);
    }

    [Fact]
    public async Task AFightShowsTheNameOfAnNpcInTheLanguageOfTheReader()
    {
        var vex = Npc("Toll Keeper", null);
        vex.Update(ContentLanguage.German, "Zollwart", vex.Category, null, null, null, WorldFactory.CreatedAt);
        var encounter = Ambush(
            Row("Toll Keeper", CombatantSource.OfNpc(vex.Id)),
            Row("Old Croaker", CombatantSource.OfNpc(Npc("Ulm", null).Id)));
        await StartAsync(encounter.Id);
        var preferences = UserPreferences.For(_context.SignedIn);
        preferences.Change(null, "de", null, null, null, WorldFactory.CreatedAt);
        _context.Preferences.FindAsync(_context.SignedIn, Arg.Any<CancellationToken>()).Returns(preferences);

        var fight = Assert.Single((await GetAsync()).Run!.Fights);

        var names = fight.Fighters.Where(fighter => fighter.CharacterId is null).Select(fighter => fighter.Name);
        Assert.Equal(["Zollwart", "Old Croaker"], names);
        Assert.Contains(Fight.Fighters, fighter => fighter.Name == "Toll Keeper");
    }

    [Theory]
    [InlineData("""[{"id":"save-dex","dice":"1d20+1"},{"id":"initiative","dice":"2d20kl1+3"}]""", "2d20kl1+3")]
    [InlineData("""[{"id":"initiative","text":"+3"}]""", null)]
    [InlineData("""[{"id":"save-dex","dice":"1d20+1"}]""", null)]
    [InlineData(null, null)]
    public async Task ACharacterRollsTheStoredInitiativeRoll(string? rolls, string? expected)
    {
        var mira = CharacterFactory.InCampaign(_campaign.Id, "Mira");
        mira.RecordCalculation(Calculation("""{"values":{"initiative":3}}""", rolls));
        Add(mira);
        var encounter = Ambush();

        var fighters = Assert.Single((await StartAsync(encounter.Id)).Run!.Fights).Fighters;

        Assert.Equal((3, expected), (fighters[0].InitiativeBonus, fighters[0].InitiativeDice));
        Assert.All(fighters.Skip(1), monster => Assert.Null(monster.InitiativeDice));
        await ChangeAsync(encounter.Id, fighter => fighter with { Initiative = 9 });
        Assert.Equal(expected, Fight.Fighters[0].InitiativeDice);
    }

    [Fact]
    public async Task FightersOfARenamedMonsterShowItsNewNameAndStayOneGroup()
    {
        var toads = CombatantSource.OfEntry(CompendiumEntryId.From(CaveToad));
        var encounter = Ambush(Row("Cave Toad", toads, 2), Row("Old Croaker", toads));
        await StartAsync(encounter.Id);
        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad"));

        var before = Assert.Single((await GetAsync()).Run!.Fights).Fighters;
        Assert.Equal(["Marsh Toad", "Marsh Toad", "Old Croaker"], before.Select(fighter => fighter.Name));
        Assert.Equal("Cave Toad", Fight.Fighters[0].Name);

        var marsh = CombatantSource.OfEntry(CompendiumEntryId.From(MarshToad));
        encounter.ChangeCombatants([.. encounter.Combatants, Row("Marsh Toad", marsh)], WorldFactory.CreatedAt);
        await _encounters.UpdateAsync(encounter, Token);
        var after = Assert.Single((await StartAsync(encounter.Id)).Run!.Fights).Fighters;

        Assert.Equal(
            [("Marsh Toad", 1), ("Marsh Toad", 2), ("Old Croaker", 3), ("Marsh Toad", 4)],
            after.Select(fighter => (fighter.Name, fighter.Number)));
        Assert.Single(after.DistinctBy(fighter => fighter.GroupKey));
    }

    [Fact]
    public async Task ANewFightPutsFormerAndNewIdsOfAMonsterIntoOneGroup()
    {
        var encounter = Ambush(
            Row("Cave Toad", CombatantSource.OfEntry(CompendiumEntryId.From(CaveToad))),
            Row("Marsh Toad", CombatantSource.OfEntry(CompendiumEntryId.From(MarshToad))));
        _context.Compendium.Rename(CaveToad, MarshToad, Text("Marsh Toad"));

        var fighters = Assert.Single((await StartAsync(encounter.Id)).Run!.Fights).Fighters;

        Assert.Equal([("Marsh Toad", 1), ("Marsh Toad", 2)], fighters.Select(fighter => (fighter.Name, fighter.Number)));
        Assert.Single(fighters.DistinctBy(fighter => fighter.GroupKey));
    }

    [Fact]
    public async Task ACharacterCreatedAfterTheEncounterJoinsUnlessThePartyWasChosen()
    {
        var mira = Add(CharacterFactory.InCampaign(_campaign.Id, "Mira"));
        var following = Ambush();
        var chosen = Ambush();
        chosen.ChangeParticipants([mira.Id], WorldFactory.CreatedAt);
        await _encounters.UpdateAsync(chosen, Token);
        Add(CharacterFactory.InCampaign(_campaign.Id, "Tom"));

        await StartAsync(following.Id);
        await StartAsync(chosen.Id);

        Assert.Equal(["Mira", "Tom"], PartyNames(following.Id).Order());
        Assert.Equal(["Mira"], PartyNames(chosen.Id));
        var shown = await new EncounterResponses(_context.Characters, _context.Articles, _sessions, _context.OpponentNames, _context.Readers)
            .CreateAsync(chosen, _campaign, Token);
        Assert.Equal([("Mira", true), ("Tom", false)], shown.Party.Select(character => (character.Name, character.TakesPart)));
    }

    [Fact]
    public async Task TheSelectionDecidesOverTheChosenPartyForThisFightOnly()
    {
        var mira = Add(CharacterFactory.InCampaign(_campaign.Id, "Mira"));
        var encounter = Ambush();
        encounter.ChangeParticipants([mira.Id], WorldFactory.CreatedAt);
        await _encounters.UpdateAsync(encounter, Token);
        var tom = Add(CharacterFactory.InCampaign(_campaign.Id, "Tom"));
        Add(CharacterFactory.InCampaign(_campaign.Id, "Ida"));

        await StartAsync(encounter.Id, Selection(characters: [new(tom.Id, true)]));
        Assert.Equal(["Mira", "Tom"], PartyNames(encounter.Id).Order());

        await EndAsync(encounter.Id);
        var version = Stored(encounter).Version;
        await StartAsync(encounter.Id, Selection(characters: [new(tom.Id, true), new(mira.Id, false)]));
        Assert.Equal(["Tom"], PartyNames(encounter.Id));
        Assert.Equal((version, mira.Id), (Stored(encounter).Version, Assert.Single(Stored(encounter).ParticipantIds!)));
    }

    [Fact]
    public async Task TheSelectionChangesQuantitiesLeavesOutAndAdds()
    {
        var toads = CombatantSource.OfEntry(CompendiumEntryId.From(CaveToad));
        var vex = Npc("Vex", null);
        var ulm = Npc("Ulm", null);
        var encounter = Ambush(
            Row("Cave Toad", toads, 2), Row("Vex", CombatantSource.OfNpc(vex.Id)), Row("Ulm", CombatantSource.OfNpc(ulm.Id)));

        var started = await StartAsync(encounter.Id, Selection(
            combatants: [new(encounter.Combatants[0].Id, 1), new(encounter.Combatants[1].Id, 0)],
            added: [Toads(2) with { Id = encounter.Combatants[0].Id }, Person(ulm)]));

        Assert.Equal(
            [("Cave Toad", 1, CaveToad, null), ("Ulm", 1, null, ulm.Id.Value), ("Cave Toad", 2, CaveToad, null), ("Cave Toad", 3, CaveToad, null)],
            Assert.Single(started.Run!.Fights).Fighters.Select(fighter =>
                (fighter.Name, fighter.Number, fighter.EntryId, fighter.NpcId)));
        Assert.Equal([2, 1, 1], Stored(encounter).Combatants.Select(combatant => combatant.Quantity));
    }

    [Fact]
    public async Task AChoiceForSomebodyWhoIsGoneIsIgnored()
    {
        var mira = Add(CharacterFactory.InCampaign(_campaign.Id, "Mira"));
        mira.Delete(WorldFactory.CreatedAt);
        var encounter = Ambush();

        await StartAsync(encounter.Id, Selection(
            characters: [new(mira.Id, true), new(CharacterId.New(), true)], combatants: [new(CombatantId.New(), 7)]));

        Assert.Equal(["Cave Toad", "Cave Toad"], Fight.Fighters.Select(fighter => fighter.Name));
    }

    [Fact]
    public async Task ASelectionIsRefusedWhileTheFightRunsOrWhenItIsNotUsable()
    {
        var encounter = Ambush();
        await Assert.ThrowsAsync<DomainException>(() =>
            StartAsync(encounter.Id, Selection(combatants: [new(encounter.Combatants[0].Id, Combatant.MaxQuantity + 1)])));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            StartAsync(encounter.Id, Selection(added: [Person(_context.Articles.Seed(ArticleFactory.InCampaign(_campaign)))])));

        await StartAsync(encounter.Id, Selection());

        await Assert.ThrowsAsync<DomainException>(() => StartAsync(encounter.Id, Selection()));
        await StartAsync(encounter.Id);
        Assert.Equal(2, Fight.Fighters.Count);
    }

    [Fact]
    public async Task LootIsMarkedPerFighterAndStaysWithARemovedOne()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        var mira = Add(CharacterFactory.InCampaign(_campaign.Id, "Mira"));
        var (first, second) = (Fight.Fighters[0].Id, Fight.Fighters[1].Id);
        await RemoveAsync(encounter.Id, [], second);
        await EndAsync(encounter.Id);

        var marked = await MarkAsync(
            encounter.Id,
            new LootMarkData(first, null, " 2d6 gold ", 1, [7], IsHandedOut: false, null),
            new LootMarkData(second, "dnd-2024:item:anything", null, 2, null, IsHandedOut: true, mira.Id));

        var fight = Assert.Single(marked.Run!.Fights);
        Assert.Equal(
            [
                (first.Value, null, "2d6 gold", 1, false, (Guid?)null),
                (second.Value, "dnd-2024:item:anything", null, 2, true, mira.Id.Value),
            ],
            fight.LootMarks.Select(mark =>
                (mark.FighterId, mark.EntryId, mark.Text, mark.Number, mark.IsHandedOut, mark.CharacterId)));
        Assert.Equal([7], fight.LootMarks[0].Rolls);
        Assert.Equal(("Cave Toad", second.Value), (Assert.Single(fight.RemovedFighters).Name, fight.RemovedFighters[0].Id));
    }

    [Fact]
    public async Task RefusesLootOfNothingAndACharacterWhoDoesNotPlayInTheCampaign()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        var id = Fight.Fighters[0].Id;
        var gold = new LootMarkData(id, null, "Gold", 1, null, IsHandedOut: true, null);
        var foreign = Add(CharacterFactory.InCampaign(CampaignFactory.Start(_world, _host).Id, "Tom"));
        var sheet = Add(SheetOf(Npc("Vex", null), "{}"));

        await Assert.ThrowsAsync<InvalidInputException>(() => MarkAsync(encounter.Id, gold with { Text = null }));
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            MarkAsync(encounter.Id, gold with { EntryId = "dnd-2024:item:rope" }));
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            MarkAsync(encounter.Id, gold with { EntryId = "rope", Text = null }));
        foreach (var character in new[] { CharacterId.New(), foreign.Id, sheet.Id })
        {
            await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
                MarkAsync(encounter.Id, gold with { CharacterId = character }));
        }

        Assert.Empty(Fight.LootMarks);
    }

    [Fact]
    public async Task CharactersAndCombatantsJoinARunningFight()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        var mira = Add(Calculated("Mira", """{"values":{"initiative":3}}"""));

        var added = await AddAsync(encounter.Id, [mira.Id, mira.Id], Toads(1), Person(Npc("Vex", null)));

        Assert.Equal(
            [("Cave Toad", 1, 2), ("Cave Toad", 2, 2), ("Mira", 1, 3), ("Cave Toad", 3, 2), ("Vex", 1, null)],
            Assert.Single(added.Run!.Fights).Fighters.Select(fighter => (fighter.Name, fighter.Number, fighter.InitiativeBonus)));
        Assert.Equal(2, Assert.Single(Stored(encounter).Combatants).Quantity);
    }

    [Fact]
    public async Task OnlyFinishedCharactersOfTheCampaignAreAdded()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        var deleted = Add(CharacterFactory.InCampaign(_campaign.Id, "Ida"));
        deleted.Delete(WorldFactory.CreatedAt);

        CharacterId[] refused =
        [
            CharacterId.New(),
            deleted.Id,
            Add(CharacterFactory.InCampaign(CampaignFactory.Start(_world, _host).Id, "Tom")).Id,
            Add(CharacterFactory.InCampaign(_campaign.Id, "Nim", status: CharacterStatus.Draft)).Id,
            Add(SheetOf(Npc("Vex", null), "{}")).Id,
        ];

        foreach (var id in refused)
        {
            await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddAsync(encounter.Id, [id]));
        }

        Assert.Equal(2, Fight.Fighters.Count);
    }

    [Fact]
    public async Task CombatantsOfALockedBookAreNotAdded()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddAsync(encounter.Id, [], Toads(1)));

        Assert.Equal(2, Fight.Fighters.Count);
    }

    [Fact]
    public async Task ARemovedFighterStaysAwayUntilItIsSentAgain()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        var fighters = Fight.Fighters;

        await RemoveAsync(encounter.Id, [], fighters[0].Id);
        await StartAsync(encounter.Id);
        Assert.Equal([fighters[1].Id], Fight.Fighters.Select(fighter => fighter.Id));

        await RemoveAsync(encounter.Id, [new FighterData(fighters[0].Id, null, 18, 4, [], IsOut: false)]);
        Assert.Equal(fighters.Select(fighter => fighter.Id), Fight.Fighters.Select(fighter => fighter.Id));
        Assert.Equal(4, Fight.Fighters[0].Damage);
    }

    [Fact]
    public async Task TemporaryHitPointsStayUntilTheyAreSent()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await ChangeAsync(encounter.Id, fighter => fighter with { TemporaryHitPoints = 7 });
        await ChangeAsync(encounter.Id);
        Assert.All(Fight.Fighters, fighter => Assert.Equal(7, fighter.TemporaryHitPoints));

        await ChangeAsync(encounter.Id, fighter => fighter with { TemporaryHitPoints = 0 });
        Assert.All(Fight.Fighters, fighter => Assert.Equal(0, fighter.TemporaryHitPoints));
    }

    [Fact]
    public async Task ALockedBookOrABrokenPluginLeavesTheValuesOpen()
    {
        var encounter = Ambush();
        _context.SourceAccess.UnlockedBooks.Clear();
        await StartAsync(encounter.Id);
        Assert.All(Fight.Fighters, fighter => Assert.Null(fighter.MaximumHitPoints));

        _context.SourceAccess.UnlockedBooks.Add("sample-book");
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), Arg.Any<string>(),
                Arg.Any<JsonElement>(), Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns<JsonElement>(_ => throw new RuleEngineException(RuleEngineFailure.ScriptError, new RulePluginScript("dnd-2024", "1.0.0", "1.0", ""), "read", "boom"));
        await EndAsync(encounter.Id);
        await StartAsync(encounter.Id);

        Assert.Equal(2, Fight.Fighters.Count);
        Assert.All(Fight.Fighters, fighter => Assert.Null(fighter.InitiativeBonus));
    }

    [Fact]
    public async Task AnNpcIsAddedToASceneForOneSession()
    {
        var bridge = Scene("The bridge");
        var vex = Npc("Vex", null);

        await NpcAsync(bridge.Id, vex.Id, isPresent: true);
        var added = await NpcAsync(bridge.Id, vex.Id, isPresent: true);

        Assert.Equal(new SessionNpcResponse(bridge.Id.Value, vex.Id.Value, "Vex"), Assert.Single(added.Run!.Npcs));
        Assert.Empty(bridge.AssignedNpcs.Value);

        vex.Delete(WorldFactory.CreatedAt);
        Assert.Empty((await GetAsync()).Run!.Npcs);
        Assert.Empty((await NpcAsync(bridge.Id, vex.Id, isPresent: false)).Run!.Npcs);
        vex.Restore(WorldFactory.CreatedAt);
        Assert.Empty((await GetAsync()).Run!.Npcs);
    }

    [Fact]
    public async Task OnlyAGameMasterAddsAnNpcOfTheCampaignToOneOfItsScenes()
    {
        var bridge = Scene("The bridge");
        var vex = Npc("Vex", null);
        var plot = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign));

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => NpcAsync(plot.Id, vex.Id, isPresent: true));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => NpcAsync(bridge.Id, plot.Id, isPresent: true));
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(() => NpcAsync(bridge.Id, vex.Id, isPresent: true));
        Assert.Null((await GetAsync()).Run);
    }

    [Fact]
    public async Task ACharacterIsAbsentFromOneSession()
    {
        var nils = Add(CharacterFactory.InCampaign(_campaign.Id, "Nils"));

        await PresenceAsync(nils.Id, isPresent: false);
        var absent = await PresenceAsync(nils.Id, isPresent: false);

        Assert.Equal([nils.Id.Value], absent.Run!.AbsentCharacterIds);

        nils.ChangeOwner(_player, WorldFactory.CreatedAt);
        nils.LeaveCampaign(WorldFactory.CreatedAt);
        Assert.Empty((await PresenceAsync(nils.Id, isPresent: true)).Run!.AbsentCharacterIds);
    }

    [Fact]
    public async Task OnlyAGameMasterMarksACharacterOfTheCampaignAsAbsent()
    {
        var nils = Add(CharacterFactory.InCampaign(_campaign.Id, "Nils"));
        var foreign = Add(CharacterFactory.InCampaign(CampaignId.New(), "Mira"));
        var deleted = Add(CharacterFactory.InCampaign(_campaign.Id, "Brom"));
        deleted.Delete(WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => PresenceAsync(foreign.Id, isPresent: false));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => PresenceAsync(deleted.Id, isPresent: false));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => PresenceAsync(CharacterId.New(), isPresent: false));
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(() => PresenceAsync(nils.Id, isPresent: false));
        Assert.Null((await GetAsync()).Run);
    }

    [Fact]
    public async Task AFightOfAnotherCampaignIsRefused()
    {
        var foreign = Encounter.Create(
            CampaignFactory.Start(_world, _host).Id, "Elsewhere", [], null, WorldFactory.CreatedAt);
        await _encounters.AddAsync(foreign, Token);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => StartAsync(foreign.Id));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => StartAsync(EncounterId.New()));
    }

    [Fact]
    public async Task ChangesEndsAndReopensAFight()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await ChangeAsync(encounter.Id, fighter => fighter with
        {
            Initiative = 17, Damage = 5, Conditions = [new("dnd-2024:rule:prone", 1), new("dnd-2024:rule:exhaustion", 3)],
        });
        Assert.All(Fight.Fighters, fighter => Assert.Equal((17, 5, 2), (fighter.Initiative, fighter.Damage, fighter.Conditions.Count)));
        await Assert.ThrowsAsync<InvalidInputException>(() =>
            ChangeAsync(encounter.Id, fighter => fighter with { Conditions = [new("prone", 1)] }));

        await EndAsync(encounter.Id);
        Assert.NotNull(Fight.EndedAt);
        await ReopenAsync(encounter.Id);
        Assert.Equal((null, 5), (Fight.EndedAt, Fight.Fighters[0].Damage));
    }

    [Fact]
    public async Task AConditionRenamedInThePackOfThePluginIsStoredWithItsNewId()
    {
        const string pack =
            """{"entries":[{"id":"dnd-2024:condition:dazed","type":"condition","name":{"en":"Dazed"},"replaces":["dnd-2024:condition:dizzy"]}]}""";
        _context.Has(Plugin("1.1.0", pack: pack));
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await ChangeConditionsAsync(encounter.Id, ("dnd-2024:condition:dizzy", 2));

        Assert.Equal([("dnd-2024:condition:dazed", 2)], ConditionsOfTheFirst());
    }

    [Theory]
    [InlineData("a,b", "b2")]
    [InlineData("b,a", "b1")]
    [InlineData("a,c", "b1")]
    public async Task MergedConditionsAreStoredOnceAndTheOneSentWithItsNewIdWins(string sent, string expected)
    {
        ReplaceConditions();
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await ChangeConditionsAsync(
            encounter.Id, [.. sent.Split(',').Select((name, index) => ($"dnd-2024:condition:{name}", index + 1))]);

        Assert.Equal([($"dnd-2024:condition:{expected[0]}", expected[1] - '0')], ConditionsOfTheFirst());
    }

    [Theory]
    [InlineData("a")]
    [InlineData("b")]
    public async Task AConditionSentTwiceUnderTheSameIdIsRefused(string name)
    {
        ReplaceConditions();
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await Assert.ThrowsAsync<DomainException>(() => ChangeConditionsAsync(
            encounter.Id, ($"dnd-2024:condition:{name}", 1), ($"dnd-2024:condition:{name}", 2)));
    }

    [Fact]
    public async Task EndingAFightMarksTheEncounterAsPlayedAndReopeningTakesItBack()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        Assert.False(Stored(encounter).IsPlayed);

        await EndAsync(encounter.Id);
        Assert.Equal(Fight.EndedAt, Stored(encounter).PlayedAt);

        await ReopenAsync(encounter.Id);
        Assert.False(Stored(encounter).IsPlayed);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ReopeningMovesTheMarkToTheLastEndedFightOfAnotherLiveSession(bool isOtherSessionDeleted)
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        await EndAsync(encounter.Id);
        var firstEnd = Fight.EndedAt!.Value;
        SessionWithEndedFight(encounter, firstEnd + Duration.FromHours(1), isOtherSessionDeleted);
        SessionWithEndedFight(encounter, firstEnd + Duration.FromHours(2), isOtherSessionDeleted);

        await ReopenAsync(encounter.Id);

        Assert.Equal(
            isOtherSessionDeleted ? null : firstEnd + Duration.FromHours(2),
            Stored(encounter).PlayedAt);
    }

    [Fact]
    public async Task ReopeningKeepsAMarkThatIsNotFromThisFight()
    {
        var encounter = Ambush();
        encounter.MarkPlayed(WorldFactory.CreatedAt, WorldFactory.CreatedAt);
        await _encounters.AddAsync(encounter, Token);
        _context.Clock.Advance(Duration.FromMinutes(10));
        await StartAsync(encounter.Id);

        await EndAsync(encounter.Id);
        await ReopenAsync(encounter.Id);

        Assert.Equal(WorldFactory.CreatedAt, Stored(encounter).PlayedAt);
    }

    [Fact]
    public async Task EndingAgainMarksAnEncounterAfterItWasUnmarkedByHand()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        await EndAsync(encounter.Id);
        var unmarked = Stored(encounter);
        unmarked.MarkUnplayed(WorldFactory.CreatedAt);
        await _encounters.AddAsync(unmarked, Token);

        await StartAsync(encounter.Id);
        await EndAsync(encounter.Id);

        Assert.True(Stored(encounter).IsPlayed);
    }

    [Fact]
    public async Task ADeletedEncounterDoesNotKeepItsFightFromEnding()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        encounter.Delete(WorldFactory.CreatedAt);
        await _encounters.AddAsync(encounter, Token);

        await EndAsync(encounter.Id);

        Assert.NotNull(Fight.EndedAt);
        Assert.False(Stored(encounter).IsPlayed);
    }

    [Fact]
    public async Task AChangeOfTheEncounterInBetweenDoesNotLoseThePlayedMark()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        _encounters.CompetingChange = stored => stored.Rename("Trap", WorldFactory.CreatedAt);

        await EndAsync(encounter.Id);

        Assert.Equal(("Trap", true), (Stored(encounter).Title, Stored(encounter).IsPlayed));
    }

    [Fact]
    public async Task ReopeningAFightWhileItsEndIsStillBeingSavedLeavesTheEncounterUnmarked()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await EndAsync(encounter.Id, OverlappedAtUpdate(() => ReopenAsync(encounter.Id)));

        Assert.Null(Fight.EndedAt);
        Assert.False(Stored(encounter).IsPlayed);
    }

    [Fact]
    public async Task EndingAFightAgainWhileItsReopeningIsStillBeingSavedKeepsTheEncounterMarked()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        await EndAsync(encounter.Id);
        var firstEnd = Fight.EndedAt;
        _context.Clock.Advance(Duration.FromMinutes(10));

        await ReopenAsync(encounter.Id, OverlappedAtUpdate(() => EndAsync(encounter.Id)));

        Assert.NotEqual(firstEnd, Fight.EndedAt);
        Assert.NotNull(Fight.EndedAt);
        Assert.Equal(Fight.EndedAt, Stored(encounter).PlayedAt);
    }

    [Fact]
    public async Task ReopeningAFightBeforeItsEndLoadsTheEncounterLeavesTheEncounterUnmarked()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);

        await EndAsync(
            encounter.Id, new OverlappedEncounterRepository(_encounters) { BeforeLoad = () => ReopenAsync(encounter.Id) });

        Assert.Null(Fight.EndedAt);
        Assert.False(Stored(encounter).IsPlayed);
    }

    [Fact]
    public async Task ReopeningTheFightsOfTwoSessionsAtOnceLeavesTheEncounterUnmarked()
    {
        var encounter = Ambush();
        await StartAsync(encounter.Id);
        await EndAsync(encounter.Id);
        var other = SessionWithEndedFight(encounter, Fight.EndedAt!.Value + Duration.FromHours(1), isDeleted: false);

        await ReopenAsync(encounter.Id, OverlappedAtUpdate(() => ReopenAsync(encounter.Id, sessionId: other)));

        Assert.False(Stored(encounter).IsPlayed);
    }

    private void ReplaceConditions() =>
        _context.Compendium.Seed(new CompendiumEntry(
            CompendiumEntryId.From("dnd-2024:condition:b"),
            [Layer() with { Replaces = [CompendiumEntryId.From("dnd-2024:condition:a"), CompendiumEntryId.From("dnd-2024:condition:c")] }]));

    private Task ChangeConditionsAsync(EncounterId id, params (string EntryId, int Level)[] conditions) =>
        ChangeAsync(id, fighter => fighter with
        {
            Conditions = [.. conditions.Select(condition => new FighterConditionData(condition.EntryId, condition.Level))],
        });

    private IEnumerable<(string EntryId, int Level)> ConditionsOfTheFirst() =>
        Fight.Fighters[0].Conditions.Select(condition => (condition.EntryId.Value, condition.Level));

    private PlayedEncounters PlayedIn(IEncounterRepository? encounters) =>
        new(encounters ?? _encounters, _sessions, _context.Clock);

    private OverlappedEncounterRepository OverlappedAtUpdate(Func<Task> command) => new(_encounters) { BeforeUpdate = command };

    private SessionId SessionWithEndedFight(Encounter encounter, Instant endedAt, bool isDeleted)
    {
        var session = Session.Create(_campaign.Id, "Another session", null, WorldFactory.CreatedAt);
        session.StartFight(encounter.Id, [], WorldFactory.CreatedAt);
        session.EndFight(encounter.Id, endedAt);
        if (isDeleted)
        {
            session.Delete(endedAt);
        }

        return _sessions.Seed(session).Id;
    }

    private Encounter Stored(Encounter encounter) => _encounters.Stored(encounter.Id.Value);

    [Fact]
    public async Task AnNpcFightsWithTheHitPointsAndConditionsOfItsArticle()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        var prone = new FighterCondition(CompendiumEntryId.From("dnd-2024:condition:prone"), 1);
        vex.ChangeVitals(new NpcVitals(null, 40, 2, [prone]));
        var encounter = Ambush(Toad(2), Row("Vex", CombatantSource.OfNpc(vex.Id)));

        var fight = Assert.Single((await StartAsync(encounter.Id)).Run!.Fights);

        Assert.Equal(
            [("Cave Toad", 18, 0, 0, 0), ("Cave Toad", 18, 0, 0, 0), ("Vex", 18, 18, 2, 1)],
            fight.Fighters.Select(fighter => (
                fighter.Name, fighter.MaximumHitPoints ?? 0, fighter.Damage, fighter.TemporaryHitPoints, fighter.Conditions.Count)));

        vex.ChangeVitals(new NpcVitals(50, 40, 0, []));
        var live = (await GetAsync()).Run!.Fights[0].Fighters[2];
        Assert.Equal((50, 40, 0, 0), (live.MaximumHitPoints, live.Damage, live.TemporaryHitPoints, live.Conditions.Count));
    }

    [Fact]
    public async Task AFightWithoutDamageLeavesHitPointsAndConditionsAsTheyAre()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        vex.ChangeVitals(new NpcVitals(null, 4, 0, []));
        var encounter = Ambush(Toad(1), Row("Vex", CombatantSource.OfNpc(vex.Id)));
        await StartAsync(encounter.Id);
        var written = false;
        _context.Articles.CompetingChange = _ => written = true;

        var response = await ChangeAsync(
            encounter.Id, fighter => fighter with { MaximumHitPoints = null, Damage = null, Conditions = null });

        Assert.False(written);
        Assert.Equal([0, 4], response.Run!.Fights[0].Fighters.Select(fighter => fighter.Damage));
        Assert.Equal([18, 18], Fight.Fighters.Select(fighter => fighter.MaximumHitPoints));
    }

    [Fact]
    public async Task AnOlderClientThatSavesValuesOfAnNpcWritesThemToTheArticle()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        var encounter = Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id)), Toad(1));
        await StartAsync(encounter.Id);
        var vexId = Fight.Fighters.Single(fighter => fighter.LiveNpcId == vex.Id).Id;

        Func<FighterData, FighterData> Sends(int damage) =>
            fighter => fighter with { Damage = fighter.FighterId == vexId ? damage : 3 };

        _context.Articles.CompetingChange = npc => npc.ChangeStatus(ArticleStatus.Stub, WorldFactory.CreatedAt);
        var response = await ChangeAsync(encounter.Id, Sends(6));

        Assert.Equal(new NpcVitals(null, 6, 0, []), vex.Vitals?.Value);
        Assert.Equal([6, 3], response.Run!.Fights[0].Fighters.Select(fighter => fighter.Damage));

        var written = false;
        _context.Articles.CompetingChange = _ => written = true;
        await ChangeAsync(encounter.Id, Sends(6));
        Assert.False(written);

        _context.Articles.CompetingChange = null;
        await ChangeAsync(encounter.Id, fighter => Sends(6)(fighter) with { MaximumHitPoints = 25 });
        Assert.Equal(new NpcVitals(25, 6, 0, []), vex.Vitals?.Value);
    }

    [Fact]
    public async Task TheValuesOfAnNpcComeFromItsStatblockWithTheChoicesItStillOffers()
    {
        var vex = Npc(
            "Vex",
            NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad), [new("knack", ["hide"]), new("gone", ["paws"])]));
        OfferKnack();

        await StartAsync(Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id))).Id);

        await _engine.Received().InvokeAsync(
            Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.ReadStatblock,
            Arg.Is<JsonElement>(input => input.GetProperty("choices").GetRawText() == """{"knack":{"options":["hide"]}}"""),
            Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task AnEndedFightKeepsTheValuesOfItsNpcsAndAReopenedOneShowsTheArticleAgain()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        var gone = Npc("Gone", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        vex.ChangeVitals(new NpcVitals(30, 30, 0, []));
        gone.ChangeVitals(new NpcVitals(null, 18, 0, []));
        var encounter = Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id)), Row("Gone", CombatantSource.OfNpc(gone.Id)));
        await StartAsync(encounter.Id);
        await RemoveAsync(encounter.Id, [], Fight.Fighters.Single(fighter => fighter.LiveNpcId == gone.Id).Id);

        await EndAsync(encounter.Id);
        vex.ChangeVitals(new NpcVitals(40, 1, 0, []));
        gone.ChangeVitals(NpcVitals.None);

        var ended = (await GetAsync()).Run!.Fights[0];
        Assert.Equal((30, 30, 18), Values(Assert.Single(ended.Fighters)));
        Assert.Equal((18, 18, 18), Values(Assert.Single(ended.RemovedFighters)));
        var reopened = (await ReopenAsync(encounter.Id)).Run!.Fights[0];
        Assert.Equal((40, 1, 18), Values(Assert.Single(reopened.Fighters)));
        Assert.Equal((18, 0, 18), Values(Assert.Single(reopened.RemovedFighters)));
        Assert.Equal(new NpcVitals(40, 1, 0, []), vex.Vitals?.Value);
    }

    [Fact]
    public async Task AFightThatEndedBeforeArticlesHadVitalsGivesItsValuesToTheArticleWhenItIsReopened()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        var encounter = Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id)));
        await StartAsync(encounter.Id);
        Rewrite(fighter => fighter with { Damage = 7 });
        await EndAsync(encounter.Id);
        Assert.Null(vex.Vitals);

        var reopened = (await ReopenAsync(encounter.Id)).Run!.Fights[0];

        Assert.Equal(7, reopened.Fighters[0].Damage);
        Assert.Equal(new NpcVitals(18, 7, 0, []), vex.Vitals?.Value);
    }

    [Fact]
    public async Task TheMaximumOfTheStatblockStaysWhenAnOlderClientEchoesTheOneTheGameMasterSet()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad)));
        vex.ChangeVitals(new NpcVitals(30, 4, 0, []));
        var encounter = Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id)), Toad(1));
        await StartAsync(encounter.Id);

        await ChangeAsync(encounter.Id, fighter => fighter with { MaximumHitPoints = 30, Damage = 4 });
        vex.ChangeVitals(new NpcVitals(null, 4, 0, []));

        var fighters = (await GetAsync()).Run!.Fights[0].Fighters;
        Assert.Equal((18, 4, 18), Values(fighters[0]));
        Assert.Equal((30, 4, null), Values(fighters[1]));
    }

    [Fact]
    public async Task AnotherStatblockOrOtherPicksChangeTheMaximumInRunningFightsOnly()
    {
        var toad = CompendiumEntryId.From(CaveToad);
        var vex = Npc("Vex", NpcStatblock.OfEntry(toad));
        var (running, over) = (Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id)), Toad(1)), Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id))));
        await StartAsync(over.Id);
        await EndAsync(over.Id);
        await StartAsync(running.Id);
        Says(25);
        OfferKnack();

        _sessions.CompetingChange = session => session.ChangeNotes("Meanwhile", WorldFactory.CreatedAt);
        await SetStatblockAsync(vex, new NpcStatblockData(CaveToad, Choices: [new("knack", ["hide"])]));

        Assert.Equal([25, 18], Maximums(running.Id));
        Assert.Equal([18], Maximums(over.Id));
        Assert.Equal("Meanwhile", _sessions.Stored(_session.Id).Run.Value.Notes);

        Says(31);
        await UpdateNpcAsync(vex, new NpcDetailsData("Bald", Statblock: new NpcStatblockData(CaveToad)));
        Assert.Equal([25, 18], Maximums(running.Id));
        await UpdateNpcAsync(vex, new NpcDetailsData("Bald", Statblock: new NpcStatblockData(CaveToad, Choices: [])));
        Assert.Equal([31, 18], Maximums(running.Id));
        await SetStatblockAsync(vex, null);
        Assert.Equal([null, 18], Maximums(running.Id));
    }

    [Fact]
    public async Task ARunningFightThatCannotBeChangedDoesNotFailTheSaveOfItsNpc()
    {
        var vex = Npc("Vex", NpcStatblock.OfEntry(CompendiumEntryId.From(CaveToad), [new("knack", ["hide"])]));
        OfferKnack();
        var encounter = Ambush(Row("Vex", CombatantSource.OfNpc(vex.Id)));
        await StartAsync(encounter.Id);
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), Arg.Any<string>(),
                Arg.Any<JsonElement>(), Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(call => new RuleEngineException(
                RuleEngineFailure.ScriptError, call.Arg<RulePluginScript>(), "describeStatblock", "stopped."));

        var saved = await SetStatblockAsync(vex, new NpcStatblockData(CaveToad, Choices: []));
        Assert.Empty(saved.Npc!.Statblock!.Choices);
        Assert.Equal([18], Maximums(encounter.Id));

        _sessions.ConflictsAhead = 100;
        Assert.Null((await SetStatblockAsync(vex, null)).Npc!.Statblock);
    }

    private static (int?, int, int?) Values(FighterResponse fighter) =>
        (fighter.MaximumHitPoints, fighter.Damage, fighter.StatblockMaximumHitPoints);

    private IEnumerable<int?> Maximums(EncounterId id) =>
        _sessions.Stored(_session.Id).Run.Value.FindFight(id)!.Fighters.Select(fighter => fighter.MaximumHitPoints);

    private void OfferKnack() =>
        Answer(
            PluginOperation.StatblockChoices,
            """[{"id":"knack","type":"pick","label":{"en":"Knack"},"count":1,"options":[{"id":"hide","label":{"en":"Hide"}}]}]""");

    private void Says(int maximum) =>
        Answer(
            PluginOperation.DescribeStatblock,
            $$$"""{"summary":"","facts":[],"scores":[],"sections":[],"values":{"hitPoints":{{{maximum}}}}}""");

    // What a fight held before hit points of NPCs were kept on their articles.
    private void Rewrite(Func<Fighter, Fighter> change)
    {
        var stored = _sessions.Stored(_session.Id);
        var fight = Fight with { Fighters = [.. Fight.Fighters.Select(change)] };
        _sessions.Seed(new Session(
            stored.Id, stored.CampaignId, stored.Title, stored.Status, stored.Date, [], stored.Plan.Value, stored.CreatedAt,
            null, null, run: new SessionRun([], string.Empty, [fight], [], [])));
    }

    private async Task<ArticleResponse> SetStatblockAsync(Article npc, NpcStatblockData? statblock) =>
        await new SetNpcStatblockCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.NpcReferencesWith(_engine),
                _context.NpcFightMaximumsWith(_sessions, _engine),
                _context.ArticleResponses,
                _context.Policy,
                _context.Clock)
            .Handle(new SetNpcStatblockCommand(npc.Id, statblock), Token);

    private async Task<ArticleResponse> UpdateNpcAsync(Article npc, NpcDetailsData details) =>
        await new UpdateArticleCommandHandler(
                _context.Articles,
                _context.Scopes,
                _context.ArticleDetailsWith(_engine),
                _context.NpcReferencesWith(_engine),
                _context.NpcFightMaximumsWith(_sessions, _engine),
                _context.ArticleResponses,
                _context.Policy,
                _context.Readers,
                _context.Clock)
            .Handle(
                new UpdateArticleCommand(npc.Id, npc.Text().Name, npc.Category, npc.Status, null, null, null, [], Npc: details), Token);

    private static Combatant Toad(int quantity) =>
        Row("Cave Toad", CombatantSource.OfEntry(CompendiumEntryId.From(CaveToad)), quantity);

    private static PathStepData New(ArticleId sceneId) => new(null, sceneId, null);

    private static PathStepData Known(SessionPathStepResponse step) => new(SessionPathStepId.From(step.Id), null, null);

    private static Combatant Row(string name, CombatantSource source, int quantity = 1) =>
        new(CombatantId.New(), name, source, CombatantSide.Enemy, quantity, []);

    private void Answer(string operation, string json) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation,
                Arg.Any<JsonElement>(), Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(ParseJson(json));

    private Article Scene(string name) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, ArticleCategory.Scene));

    private Article Npc(string name, NpcStatblock? statblock)
    {
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, ArticleCategory.Person));
        npc.ChangeNpc(new NpcDetails(statblock, []), WorldFactory.CreatedAt);
        return npc;
    }

    [Fact]
    public async Task ACompanionFightsOnceAsAnAllyOfTheGroupAlsoWhenItJoinsDuringTheFight()
    {
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Vex", ArticleCategory.Person));
        var vex = Add(SheetOf(npc, """{"values":{"initiative":3}}"""));
        npc.ChangeNpc(NpcDetails.Empty.WithStatblock(NpcStatblock.OfCharacter(vex.Id)), WorldFactory.CreatedAt);
        var before = Ambush(Row("Vex", CombatantSource.OfNpc(npc.Id), 1));
        await StartAsync(before.Id);

        vex.JoinGroup(null, WorldFactory.CreatedAt);
        var joined = (await AddAsync(before.Id, [vex.Id])).Run!.Fights.Single(fight => fight.EncounterId == before.Id.Value);
        Assert.Equal(FighterSide.Ally, Assert.Single(joined.Fighters, fighter => fighter.CharacterId == vex.Id.Value).Side);

        var next = Ambush(Row("Vex", CombatantSource.OfNpc(npc.Id), 1));
        var fight = (await StartAsync(next.Id)).Run!.Fights.Single(fight => fight.EncounterId == next.Id.Value);
        Assert.Equal(FighterSide.Ally, Assert.Single(fight.Fighters, fighter => fighter.Name == "Vex").Side);
    }

    [Fact]
    public async Task AnNpcThatFoughtWithoutACharacterStaysOneFighterWhenItJoinsTheGroup()
    {
        var npc = _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, "Vex", ArticleCategory.Person));
        var ambush = Ambush(Row("Vex", CombatantSource.OfNpc(npc.Id), 1));
        await StartAsync(ambush.Id);
        var vex = Add(SheetOf(npc, """{"values":{"initiative":3}}"""));
        vex.JoinGroup(null, WorldFactory.CreatedAt);

        var fight = (await AddAsync(ambush.Id, [vex.Id])).Run!.Fights.Single(fight => fight.EncounterId == ambush.Id.Value);

        var fighter = Assert.Single(fight.Fighters, fighter => fighter.Name == "Vex");
        Assert.Equal((FighterSide.Ally, vex.Id.Value), (fighter.Side, fighter.CharacterId));

        vex.ReturnToNpc(_context.CurrentUser.Id, WorldFactory.CreatedAt);
        var again = (await AddAsync(ambush.Id, [], new CombatantData(null, "Vex", null, null, npc.Id, CombatantSide.Enemy, 1, null)))
            .Run!.Fights.Single(fight => fight.EncounterId == ambush.Id.Value);
        Assert.Equal(FighterSide.Enemy, Assert.Single(again.Fighters, fighter => fighter.Name == "Vex").Side);
    }

    private Character Calculated(string name, string stats)
    {
        var character = CharacterFactory.InCampaign(_campaign.Id, name);
        character.RecordCalculation(Calculation(stats));
        return character;
    }

    private Character SheetOf(Article npc, string stats)
    {
        var character = Character.StartForNpc(
            npc.Id, _campaign.Id, _campaign.RuleSystemId, npc.Text().Name, "create", "review", "{}", StateVersions.Current, WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.RecordCalculation(Calculation(stats));
        return character;
    }

    private static CharacterCalculation Calculation(string stats, string? rolls = null) =>
        new(
            "1.0.0",
            WorldFactory.CreatedAt,
            stats,
            rolls is null ? new Dictionary<string, string>() : new Dictionary<string, string> { ["en"] = rolls });

    private Character Add(Character character)
    {
        _context.Characters.AddAsync(character, CancellationToken.None);
        return character;
    }

    private Encounter Ambush(params Combatant[] combatants)
    {
        var encounter = Encounter.Create(_campaign.Id, "Ambush", [], null, WorldFactory.CreatedAt);
        encounter.ChangeCombatants(
            combatants.Length > 0
                ? combatants
                : [Row("Cave Toad", CombatantSource.OfEntry(CompendiumEntryId.From(CaveToad)), 2)],
            WorldFactory.CreatedAt);
        _encounters.AddAsync(encounter, CancellationToken.None);
        return encounter;
    }

    private Func<Task>[] Commands(EncounterId id) =>
    [
        () => PathAsync(),
        () => NotesAsync("x"),
        () => StartAsync(id),
        () => HandleAsync(
            new ChangeSessionFightCommandHandler(
                Editor, Conditions, FightVitals, _context.Policy), new ChangeSessionFightCommand(_session.Id, id, 0, null, [])),
        () => StartAsync(id, Selection()),
        () => AddAsync(id, []),
        () => EndAsync(id),
        () => ReopenAsync(id),
        () => MarkAsync(id),
    ];

    private Task<SessionResponse> MarkAsync(EncounterId id, params LootMarkData[] marks) =>
        HandleAsync(
            new MarkSessionFightLootCommandHandler(Editor, _context.Characters, _context.Policy),
            new MarkSessionFightLootCommand(_session.Id, id, marks));

    private async Task<SessionResponse> HandleAsync<TCommand>(ICommandHandler<TCommand, SessionResponse> handler, TCommand command)
        where TCommand : ICommand<SessionResponse> => await handler.Handle(command, Token);

    private Task<SessionResponse> PathAsync(params PathStepData[] steps) =>
        HandleAsync(
            new ChangeSessionPathCommandHandler(
                Editor, _sessions, _context.Articles, _context.Policy),
            new ChangeSessionPathCommand(_session.Id, steps));

    private async Task<SessionResponse> NpcAsync(ArticleId sceneId, ArticleId npcId, bool isPresent) =>
        await new SetSessionNpcCommandHandler(Editor, _context.Articles, _context.Policy)
            .Handle(new SetSessionNpcCommand(_session.Id, sceneId, npcId, isPresent), Token);

    private async Task<SessionResponse> PresenceAsync(CharacterId characterId, bool isPresent) =>
        await new SetSessionCharacterPresenceCommandHandler(Editor, _context.Characters, _context.Policy)
            .Handle(new SetSessionCharacterPresenceCommand(_session.Id, characterId, isPresent), Token);

    private Task<SessionResponse> NotesAsync(string notes) =>
        HandleAsync(
            new ChangeSessionNotesCommandHandler(Editor, _context.Policy), new ChangeSessionNotesCommand(_session.Id, notes));

    private ContenderLoader ContenderLoader => _context.ContenderLoader(_engine);

    private HazardContenderLoader HazardLoader => _context.HazardContenderLoader(_engine);

    private EncounterHazard Hazard(string type, int quantity = 1, int? initiative = null, int? level = null, string? data = null)
    {
        var id = $"dnd-2024:{type}:{type}-{++_hazards}";
        _context.Compendium.Seed(Entry(id, name: Text(type), data: data ?? """{"frame":{"hitPoints":40}}"""));
        return new EncounterHazard(
            HazardId.New(), type, CompendiumEntryId.From(id), quantity, note: null, initiative, level);
    }

    private Encounter Trapped(params EncounterHazard[] hazards)
    {
        var encounter = Encounter.Create(_campaign.Id, "Ambush", [], null, WorldFactory.CreatedAt);
        encounter.ChangeHazards(hazards, WorldFactory.CreatedAt);
        _encounters.AddAsync(encounter, CancellationToken.None);
        return encounter;
    }

    private void Retrap(Encounter encounter, params EncounterHazard[] hazards)
    {
        var stored = Stored(encounter);
        stored.ChangeHazards(hazards, WorldFactory.CreatedAt);
        _encounters.UpdateAsync(stored, CancellationToken.None);
    }

    private Task<SessionResponse> AddHazardsAsync(EncounterId id, params HazardId[] hazards) =>
        HandleAsync(
            new AddSessionFightersCommandHandler(
                Editor, _context.Characters, _encounters, References, ContenderLoader, HazardLoader, _context.Policy),
            new AddSessionFightersCommand(_session.Id, id, [], [], HazardIds: hazards));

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

    private static FightSelectionData Selection(
        FightCharacterChoiceData[]? characters = null,
        FightCombatantChoiceData[]? combatants = null,
        CombatantData[]? added = null) => new(characters ?? [], combatants ?? [], added ?? []);

    private static CombatantData Toads(int quantity) =>
        new(null, "Cave Toad", CaveToad, null, null, CombatantSide.Enemy, quantity, null);

    private static CombatantData Person(Article npc) =>
        new(null, npc.Text().Name, null, null, npc.Id, CombatantSide.Enemy, 1, null);

    private Task<SessionResponse> AddAsync(EncounterId id, CharacterId[] characters, params CombatantData[] combatants) =>
        HandleAsync(
            new AddSessionFightersCommandHandler(
                Editor, _context.Characters, _encounters, References, ContenderLoader, HazardLoader, _context.Policy),
            new AddSessionFightersCommand(_session.Id, id, characters, combatants));

    private Task<SessionResponse> RemoveAsync(EncounterId id, FighterData[] sent, params FighterId[] removed) =>
        HandleAsync(
            new ChangeSessionFightCommandHandler(
                Editor, Conditions, FightVitals, _context.Policy),
            new ChangeSessionFightCommand(_session.Id, id, 0, null, sent, removed));

    private Task<SessionResponse> StartAsync(EncounterId id, FightSelectionData? selection = null) =>
        HandleAsync(
            new StartSessionFightCommandHandler(
                Editor, _encounters, _context.Characters, References, ContenderLoader, HazardLoader, _context.Policy),
            new StartSessionFightCommand(_session.Id, id, Selection: selection));

    private Task<SessionResponse> ChangeAsync(EncounterId id, Func<FighterData, FighterData>? change = null) =>
        HandleAsync(
            new ChangeSessionFightCommandHandler(
                Editor, Conditions, FightVitals, _context.Policy),
            new ChangeSessionFightCommand(
                _session.Id,
                id,
                0,
                null,
                [
                    .. Fight.Fighters
                        .Select(fighter => new FighterData(fighter.Id, null, fighter.MaximumHitPoints, 0, [], IsOut: false))
                        .Select(change ?? (fighter => fighter)),
                ]));

    private Task<SessionResponse> EndAsync(EncounterId id, IEncounterRepository? encounters = null) =>
        HandleAsync(
            new EndSessionFightCommandHandler(Editor, FightVitals, PlayedIn(encounters), _context.Policy),
            new EndSessionFightCommand(_session.Id, id));

    private Task<SessionResponse> ReopenAsync(
        EncounterId id, IEncounterRepository? encounters = null, SessionId? sessionId = null) =>
        HandleAsync(
            new ReopenSessionFightCommandHandler(Editor, FightVitals, PlayedIn(encounters), _context.Policy),
            new ReopenSessionFightCommand(sessionId ?? _session.Id, id));

    private ValueTask<SessionResponse> GetAsync() =>
        new GetSessionQueryHandler(_sessions, new SessionAccess(_context.Campaigns), Responses, _context.Policy)
            .Handle(new GetSessionQuery(_session.Id), Token);
}
