using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Sessions;

public sealed class SessionRunTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 4, 19, 0);
    private static readonly CompendiumEntryId Goblin = CompendiumEntryId.From("dnd-2024:monster:goblin");
    private static readonly CompendiumEntryId Prone = CompendiumEntryId.From("dnd-2024:rule:prone");
    private static readonly FighterValues GoblinValues = new(2, 10);

    private readonly Session _session = Session.Create(CampaignId.New(), "Session 1", null, Now);
    private readonly EncounterId _encounter = EncounterId.New();

    private SessionFight Fight => _session.Run.Value.FindFight(_encounter)!;

    [Fact]
    public void AStepIsEitherASceneOrANote()
    {
        Assert.Throws<DomainException>(() => new SessionPathStep(SessionPathStepId.New(), null, null, Now));
        Assert.Throws<DomainException>(() => new SessionPathStep(SessionPathStepId.New(), ArticleId.New(), "note", Now));
        Assert.Throws<DomainException>(() => Note("  "));
        Assert.Throws<DomainException>(() => Note(new string('x', SessionPathStep.NoteMaxLength + 1)));
        Assert.Equal("They bribed the guard", Note(" They bribed the guard ").Note);
    }

    [Fact]
    public void KeepsAPathOfDifferentSteps()
    {
        var step = Note("one");
        _session.ChangePath([step, Note("two")], Now);

        Assert.Equal(["one", "two"], _session.Run.Value.Path.Select(entry => entry.Note));
        Assert.Throws<DomainException>(() => _session.ChangePath([step, step], Now));
        Assert.Throws<DomainException>(() =>
            _session.ChangePath([.. Enumerable.Range(0, SessionRun.MaxSteps + 1).Select(index => Note($"{index}"))], Now));
    }

    [Fact]
    public void LimitsTheNotes()
    {
        _session.ChangeNotes("Mira owes the innkeeper.", Now);
        Assert.Equal("Mira owes the innkeeper.", _session.Run.Value.Notes);
        Assert.Throws<DomainException>(() => _session.ChangeNotes(new string('x', SessionRun.NotesMaxLength + 1), Now));
    }

    [Fact]
    public void AnNpcIsAddedToASceneOnceAndSurvivesEveryOtherChange()
    {
        var (bridge, cellar, vex) = (ArticleId.New(), ArticleId.New(), ArticleId.New());

        _session.AddNpc(bridge, vex, Now);
        _session.AddNpc(bridge, vex, Now);
        _session.AddNpc(cellar, vex, Now);
        _session.ChangePath([Note("one")], Now);
        _session.ChangeNotes("x", Now);
        Start(Monsters(1));
        Start(Monsters(1));
        _session.EndFight(_encounter, Now);
        _session.ReopenFight(_encounter, Now);
        _session.MapEntryReferences((_, _, value, _) => value);

        Assert.Equal([new SessionNpc(bridge, vex), new SessionNpc(cellar, vex)], _session.Run.Value.Npcs);

        _session.RemoveNpc(bridge, vex, Now);
        _session.RemoveNpc(bridge, vex, Now);

        Assert.Equal([new SessionNpc(cellar, vex)], _session.Run.Value.Npcs);
    }

    [Fact]
    public void LimitsTheAddedNpcs()
    {
        for (var index = 0; index < SessionRun.MaxNpcs; index++)
        {
            _session.AddNpc(ArticleId.New(), ArticleId.New(), Now);
        }

        Assert.Throws<DomainException>(() => _session.AddNpc(ArticleId.New(), ArticleId.New(), Now));
    }

    [Fact]
    public void AnAbsentCharacterIsListedOnceAndSurvivesEveryOtherChange()
    {
        var (nils, mira, vex) = (CharacterId.New(), CharacterId.New(), ArticleId.New());

        _session.SetCharacterPresence(nils, isPresent: false, Now);
        var run = _session.Run.Value;
        _session.SetCharacterPresence(nils, isPresent: false, Now);
        _session.SetCharacterPresence(mira, isPresent: true, Now);
        Assert.Same(run, _session.Run.Value);
        _session.SetCharacterPresence(mira, isPresent: false, Now);
        _session.ChangePath([Note("one")], Now);
        _session.ChangeNotes("x", Now);
        _session.AddNpc(vex, vex, Now);
        _session.RemoveNpc(vex, vex, Now);
        Start(Monsters(1));
        Start(Monsters(1));
        _session.EndFight(_encounter, Now);
        _session.ReopenFight(_encounter, Now);
        _session.MapEntryReferences((_, _, value, _) => value);

        Assert.Equal([nils, mira], _session.Run.Value.AbsentCharacterIds);

        _session.SetCharacterPresence(nils, isPresent: true, Now);

        Assert.Equal([mira], _session.Run.Value.AbsentCharacterIds);
    }

    [Fact]
    public void LimitsTheAbsentCharacters()
    {
        for (var index = 0; index < SessionRun.MaxAbsentCharacters; index++)
        {
            _session.SetCharacterPresence(CharacterId.New(), isPresent: false, Now);
        }

        Assert.Throws<DomainException>(() => _session.SetCharacterPresence(CharacterId.New(), isPresent: false, Now));
    }

    [Fact]
    public void ADeletedSessionIsNotRun()
    {
        _session.Delete(Now);

        Assert.Throws<DomainException>(() => _session.ChangeNotes("x", Now));
        Assert.Throws<DomainException>(() => Start(Monsters(1)));
    }

    [Fact]
    public void EqualMonstersOfASideShareAGroupAndNpcsStandAlone()
    {
        Start(
            Monsters(2),
            Monsters(1),
            Monsters(1, CombatantSide.Ally),
            Npc("Vex"),
            Npc("Ulm"),
            Contender.Of(CharacterFactory.InCampaign(_session.CampaignId, "Mira"), new FighterValues(3, null)));

        Assert.Equal([1, 2, 3, 1, 1, 1, 1], Fight.Fighters.Select(fighter => fighter.Number));
        Assert.Equal([3, 1, 1, 1, 1], Fight.Fighters.GroupBy(fighter => fighter.GroupKey).Select(group => group.Count()));
        Assert.Equal((2, 10), (Fight.Fighters[0].InitiativeBonus, Fight.Fighters[0].MaximumHitPoints));
        Assert.Equal(FighterSide.Party, Fight.Fighters[^1].Side);
        Assert.Equal((0, null), (Fight.Round, Fight.ActiveFighterId));
    }

    [Fact]
    public void AGroupHasOneInitiative()
    {
        Start(Monsters(2));
        var states = States();

        Assert.Throws<DomainException>(() => Change(0, null, [states[0] with { Initiative = 12 }, states[1]]));
        Change(0, null, [.. states.Select(state => state with { Initiative = 12 })]);

        Assert.All(Fight.Fighters, fighter => Assert.Equal(12, fighter.Initiative));
    }

    [Fact]
    public void ChecksTheStateOfAFighter()
    {
        Start(Monsters(1));
        var state = States()[0];

        Assert.Throws<DomainException>(() => Change(0, null, [state with { Damage = 11 }]));
        Assert.Throws<DomainException>(() => Change(0, null, [state with { Damage = -1 }]));
        Assert.Throws<DomainException>(() => Change(0, null, [state with { Conditions = [new(Prone, 0)] }]));
        Assert.Throws<DomainException>(() => Change(0, null, [state with { Conditions = [new(Prone, 1), new(Prone, 2)] }]));
        Assert.Throws<DomainException>(() => Change(0, null, [state with { FighterId = FighterId.New() }]));

        Change(0, null, [state with { Damage = 10, Conditions = [new(Prone, 1)] }]);
        Assert.Equal(10, Fight.Fighters[0].Damage);
        Assert.Equal(Prone, Assert.Single(Fight.Fighters[0].Conditions).EntryId);
    }

    [Fact]
    public void TemporaryHitPointsAreKeptUnlessTheyAreSent()
    {
        Start(Monsters(1));
        var state = States()[0];

        Assert.Throws<DomainException>(() => Change(0, null, [state with { TemporaryHitPoints = -1 }]));
        Assert.Throws<DomainException>(() => Change(0, null, [state with { TemporaryHitPoints = Fighter.MaxHitPoints + 1 }]));

        Change(0, null, [state with { TemporaryHitPoints = 8 }]);
        Change(0, null, [state with { TemporaryHitPoints = null }]);
        Assert.Equal(8, Fight.Fighters[0].TemporaryHitPoints);

        Change(0, null, [state with { TemporaryHitPoints = 0 }]);
        Assert.Equal(0, Fight.Fighters[0].TemporaryHitPoints);
    }

    [Fact]
    public void ACharacterKeepsItsHitPointsOnTheSheet()
    {
        Start(Contender.Of(CharacterFactory.InCampaign(_session.CampaignId, "Mira"), new FighterValues(3, 20)));

        Assert.Null(Fight.Fighters[0].MaximumHitPoints);
        Assert.Throws<DomainException>(() => Change(0, null, [States()[0] with { Damage = 1 }]));
        Assert.Throws<DomainException>(() => Change(0, null, [States()[0] with { TemporaryHitPoints = 1 }]));
        Change(0, null, [States()[0] with { TemporaryHitPoints = 0 }]);
    }

    [Fact]
    public void SomebodyWhoTakesPartHasTheTurn()
    {
        Start(Npc("Vex"), Npc("Ulm"));
        var states = States();

        Assert.Throws<DomainException>(() => Change(0, states[0].FighterId, states));
        Assert.Throws<DomainException>(() => Change(1, null, states));
        Assert.Throws<DomainException>(() =>
            Change(1, states[0].FighterId, [states[0] with { IsOut = true }, states[1]]));

        Change(1, states[1].FighterId, states);
        Assert.Equal((1, states[1].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
        Change(1, null, [.. states.Select(state => state with { IsOut = true })]);
        Assert.Null(Fight.ActiveFighterId);
    }

    [Fact]
    public void AWaitingHazardPassesTheTurnToTheFirstInTheNextRound()
    {
        Start(Npc("Vex"), Trap(), Npc("Ulm"));
        FighterState[] states = [States()[0] with { Initiative = 9 }, States()[1], States()[2] with { Initiative = 14 }];
        Change(2, states[0].FighterId, states);

        Change(2, states[1].FighterId, states);

        Assert.Equal((3, states[2].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
        Assert.Throws<DomainException>(() => Change(0, states[1].FighterId, states));
        Assert.Throws<DomainException>(() =>
            Change(3, states[1].FighterId, [states[0], states[1] with { IsOut = true }, states[2]]));
    }

    [Fact]
    public void AWaitingHazardPassesTheTurnToSomebodyWhoIsNotDownIfThereIsOne()
    {
        Start(Monsters(1), Npc("Vex"), Trap());
        FighterState[] states = [States()[0] with { Initiative = 14, Damage = 10 }, States()[1] with { Initiative = 9 }, States()[2]];
        Change(1, states[1].FighterId, states);

        Change(1, states[2].FighterId, states);
        Assert.Equal((2, states[1].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));

        Change(2, states[2].FighterId, [states[0], states[1] with { IsOut = true }, states[2]]);
        Assert.Equal((3, states[0].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
    }

    [Fact]
    public void AWaitingHazardLeavesTheTurnToNobodyWhenNobodyTakesTurns()
    {
        Start(Npc("Vex"), Trap());
        var states = States();

        Change(1, states[1].FighterId, [states[0] with { IsOut = true }, states[1]]);

        Assert.Equal((1, null), (Fight.Round, Fight.ActiveFighterId));
    }

    [Fact]
    public void AFightThatStartsWithAWaitingHazardStartsInRoundOne()
    {
        Start(Trap(), Monsters(1));
        var states = States();

        Change(1, states[0].FighterId, [states[0], states[1] with { Damage = 10 }]);
        Assert.Equal((1, states[1].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
    }

    [Fact]
    public void WhoeverStandsBehindAWaitingHazardKeepsItsTurnInTheRound()
    {
        Start(Npc("Vex"), Trap(), Npc("Ulm"));
        FighterState[] states = [States()[0] with { Initiative = 9 }, States()[1], States()[2]];
        Change(1, states[0].FighterId, states);

        Change(1, states[1].FighterId, states);

        Assert.Equal((1, states[2].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
    }

    [Fact]
    public void AHazardTakenOutOfTheInitiativePassesItsTurnOn()
    {
        Start(Npc("Ulm"), Npc("Vex"), Trap(initiative: 15));
        FighterState[] states = [States()[0] with { Initiative = 20 }, States()[1] with { Initiative = 9 }, States()[2]];
        Change(1, states[2].FighterId, states);

        Change(1, states[2].FighterId, [states[0], states[1], states[2] with { Initiative = null }]);

        Assert.Equal((1, states[1].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
    }

    [Fact]
    public void PassingTheTurnOnStaysWithinTheLastRound()
    {
        Start(Npc("Vex"), Trap());
        FighterState[] states = [States()[0] with { Initiative = 9 }, States()[1]];
        Change(SessionFight.MaxRounds, states[0].FighterId, states);

        Change(SessionFight.MaxRounds, states[1].FighterId, states);

        Assert.Equal((SessionFight.MaxRounds, states[0].FighterId), (Fight.Round, Fight.ActiveFighterId!.Value));
    }

    [Fact]
    public void TheOrderOfTheListIsKept()
    {
        Start(Npc("Vex"), Npc("Ulm"));

        Change(0, null, [.. States().Reverse()]);
        Assert.Equal(["Ulm", "Vex"], Fight.Fighters.Select(fighter => fighter.Name));

        Change(0, null, [States()[1]]);
        Assert.Equal(["Vex", "Ulm"], Fight.Fighters.Select(fighter => fighter.Name));
    }

    [Fact]
    public void StartingAgainAddsWhoIsMissing()
    {
        var goblins = Goblins(1);
        Start(Contender.Of(goblins, null, GoblinValues));
        Change(1, States()[0].FighterId, [States()[0] with { Initiative = 14, Damage = 4 }]);

        var more = new Combatant(goblins.Id, "Goblin", goblins.Source, goblins.Side, 2, []);
        Start(Contender.Of(more, null, GoblinValues), Npc("Vex"));

        Assert.Equal((1, 3), (Fight.Round, Fight.Fighters.Count));
        Assert.Equal([(1, 14, 4), (2, 14, 0)], Fight.Fighters.Take(2).Select(fighter =>
            (fighter.Number, fighter.Initiative!.Value, fighter.Damage)));
        Assert.Null(Fight.Fighters[2].Initiative);
    }

    [Fact]
    public void EndsReopensAndStartsAfresh()
    {
        Start(Monsters(1));
        Change(0, null, [States()[0] with { Damage = 4 }]);

        _session.EndFight(_encounter, Now);
        Assert.Equal(Now, Fight.EndedAt);
        Assert.Throws<DomainException>(() => Change(0, null, States()));

        _session.ReopenFight(_encounter, Now);
        Assert.Equal((null, 4), (Fight.EndedAt, Fight.Fighters[0].Damage));

        _session.EndFight(_encounter, Now);
        Start(Monsters(1));
        Assert.Equal((null, 0), (Fight.EndedAt, Fight.Fighters[0].Damage));
        Assert.Single(_session.Run.Value.Fights);
    }

    [Fact]
    public void LimitsFightersAndFights()
    {
        Assert.Throws<DomainException>(() => Start(Monsters(50), Monsters(50), Monsters(50), Monsters(50), Monsters(1)));
        Assert.Throws<DomainException>(() => _session.EndFight(_encounter, Now));

        for (var index = 0; index < SessionRun.MaxFights; index++)
        {
            _session.StartFight(EncounterId.New(), [], Now);
        }

        Assert.Throws<DomainException>(() => Start(Monsters(1)));
    }

    [Fact]
    public void ARemovedFighterComesBackWithItsStateAtThePlaceItIsListed()
    {
        Start(Npc("Vex"), Npc("Ulm"), Npc("Ash"));
        var states = States();
        states[1] = states[1] with { Initiative = 9, Damage = 4, Conditions = [new(Prone, 1)] };
        Change(1, states[0].FighterId, states);

        Change(1, states[0].FighterId, [states[0], states[2]], states[1].FighterId);

        Assert.Equal(["Vex", "Ash"], Fight.Fighters.Select(fighter => fighter.Name));
        var removed = Assert.Single(Fight.Removed);
        Assert.Equal(("Ulm", 9, 4, 1), (removed.Name, removed.Initiative, removed.Damage, removed.Conditions.Count));

        Change(1, states[0].FighterId, [states[0], states[2]], states[1].FighterId);
        Assert.Single(Fight.Removed);

        Change(1, states[0].FighterId, states);
        Assert.Equal(["Vex", "Ulm", "Ash"], Fight.Fighters.Select(fighter => fighter.Name));
        Assert.Equal((9, 4, 1), (Fight.Fighters[1].Initiative, Fight.Fighters[1].Damage, Fight.Fighters[1].Conditions.Count));
        Assert.Empty(Fight.Removed);
    }

    [Fact]
    public void ARemovedFighterIsNeitherUnknownNorListedNorOnTurn()
    {
        Start(Npc("Vex"), Npc("Ulm"));
        var states = States();
        Change(1, states[0].FighterId, states);

        Assert.Throws<DomainException>(() => Change(1, states[0].FighterId, states, states[1].FighterId));
        Assert.Throws<DomainException>(() => Change(1, states[0].FighterId, states, FighterId.New()));
        Assert.Throws<DomainException>(() => Change(1, states[0].FighterId, [states[1]], states[0].FighterId));

        Change(1, states[1].FighterId, [states[1]], states[0].FighterId);
        Change(1, null, [], states[1].FighterId);
        Assert.Equal((0, 2), (Fight.Fighters.Count, Fight.Removed.Count));
    }

    [Fact]
    public void AFighterInNeitherListStays()
    {
        Start(Npc("Vex"), Npc("Ulm"));
        var states = States();

        Change(0, null, [], states[0].FighterId);

        Assert.Equal(["Ulm"], Fight.Fighters.Select(fighter => fighter.Name));
    }

    [Fact]
    public void LateMonstersTakeOverTheInitiativeAndNeverANumberAgain()
    {
        Start(Monsters(3));
        Change(0, null, [.. States().Select(state => state with { Initiative = 14 })]);
        var third = States()[2];
        Change(0, null, [], third.FighterId);

        Add(Monsters(2), Monsters(1, CombatantSide.Ally));

        Assert.Equal(
            [(1, 14), (2, 14), (4, 14), (5, 14), (1, null)],
            Fight.Fighters.Select(fighter => (fighter.Number, fighter.Initiative)));
        Assert.Equal(2, Fight.Fighters.DistinctBy(fighter => fighter.GroupKey).Count());

        Change(0, null, [third]);
        Assert.Equal([3, 1, 2, 4, 5, 1], Fight.Fighters.Select(fighter => fighter.Number));
    }

    [Fact]
    public void ACharacterAndAnNpcTakePartOnlyOnce()
    {
        var (mira, vex) = (Character("Mira"), ArticleId.New());
        Start(mira, Npc("Vex", vex), Npc("Vex", vex));
        Assert.Equal(["Mira", "Vex"], Fight.Fighters.Select(fighter => fighter.Name));

        Add(mira, Npc("Vex", vex), Character("Tom"), Npc("Ulm"));

        Assert.Equal(["Mira", "Vex", "Tom", "Ulm"], Fight.Fighters.Select(fighter => fighter.Name));
    }

    [Fact]
    public void AddingARemovedCharacterOrNpcBringsItBackIntoTheFight()
    {
        var (mira, vex) = (Character("Mira"), ArticleId.New());
        Start(mira, Npc("Vex", vex));
        var before = States().Select(state => state with { Initiative = 11, IsOut = true }).ToArray();
        Change(0, null, before);
        Change(0, null, [], before[0].FighterId, before[1].FighterId);

        Add(mira, Npc("Vex", vex));

        Assert.Equal(
            before.Select(state => (state.FighterId, (int?)11, false)),
            Fight.Fighters.Select(fighter => (fighter.Id, fighter.Initiative, fighter.IsOut)));
        Assert.Empty(Fight.Removed);
    }

    [Fact]
    public void ARemovedNpcComesBackOnTheChosenSide()
    {
        var vex = ArticleId.New();
        Start(Npc("Vex", vex));
        Change(0, null, [], Fight.Fighters[0].Id);

        Add(Npc("Vex", vex, CombatantSide.Ally));

        Assert.Equal(FighterSide.Ally, Assert.Single(Fight.Fighters).Side);
    }

    [Fact]
    public void StartingAgainDoesNotBringBackWhoWasRemoved()
    {
        var (mira, goblins, vex) = (Character("Mira"), Monsters(2), ArticleId.New());
        Start(mira, goblins, Npc("Vex", vex));
        var states = States();
        Change(0, null, [states[1]], states[0].FighterId, states[2].FighterId, states[3].FighterId);

        Start(mira, goblins, Npc("Vex", vex));

        Assert.Equal([states[1].FighterId], Fight.Fighters.Select(fighter => fighter.Id));
        Assert.Equal(3, Fight.Removed.Count);
    }

    [Fact]
    public void WhoJoinsAnEmptyFightHasTheTurn()
    {
        Start(Npc("Vex"));
        var vex = States()[0];
        Change(2, vex.FighterId, [vex]);
        Change(2, null, [vex with { IsOut = true }]);

        Add(Npc("Ulm"));

        Assert.Equal((2, Fight.Fighters[1].Id), (Fight.Round, Fight.ActiveFighterId!.Value));
    }

    [Fact]
    public void NobodyIsAddedToAnEndedOrUnknownFightAndANewFightNeedsTheOldOneToEnd()
    {
        Assert.Throws<DomainException>(() => Add(Monsters(1)));
        _session.StartNewFight(_encounter, [Monsters(1)], Now);
        Assert.Throws<DomainException>(() => _session.StartNewFight(_encounter, [Monsters(1)], Now));

        _session.EndFight(_encounter, Now);
        Assert.Throws<DomainException>(() => Add(Monsters(1)));
        _session.StartNewFight(_encounter, [Monsters(3)], Now);

        Assert.Equal((3, null), (Fight.Fighters.Count, Fight.EndedAt));
    }

    [Fact]
    public void RemovedFightersMakeRoomAndTheOldestAreForgotten()
    {
        Start(Monsters(50), Monsters(50), Monsters(50), Monsters(50));
        var first = States();
        Assert.Throws<DomainException>(() => Add(Monsters(1)));

        Change(0, null, [], [.. first.Select(state => state.FighterId)]);
        Add(Monsters(1));
        Assert.Throws<DomainException>(() => Change(0, null, first));

        Change(0, null, [], States()[0].FighterId);
        Assert.Equal(SessionFight.MaxFighters, Fight.Removed.Count);
        Assert.DoesNotContain(Fight.Removed, fighter => fighter.Id == first[0].FighterId);
        Assert.Equal(201, Fight.Removed[^1].Number);
    }

    [Fact]
    public void LootMarksAreReplacedByTheirKeyAndRemovedWhenEmpty()
    {
        Start(Monsters(2));
        var (first, second) = (Fight.Fighters[0].Id, Fight.Fighters[1].Id);
        var mira = CharacterId.New();

        Mark(Loot(first, rolls: [7]), Loot(second), Loot(first, number: 2, rolls: [1]));
        Assert.Equal([(first, 1), (first, 2)], Fight.LootMarks.Select(mark => (mark.FighterId, mark.Number)));

        Mark(Loot(first, rolls: [7], isHandedOut: true, characterId: mira), Loot(second, isHandedOut: true));
        Mark(Loot(second, isHandedOut: true));
        Assert.Equal(
            [(first, 1, true, (CharacterId?)mira), (first, 2, false, null), (second, 1, true, null)],
            Fight.LootMarks.Select(mark => (mark.FighterId, mark.Number, mark.IsHandedOut, mark.CharacterId)));

        Mark(Loot(first), Loot(first, number: 2));
        Assert.Equal(second, Assert.Single(Fight.LootMarks).FighterId);
    }

    [Fact]
    public void LootMarksBelongToTheFightAndStayUntilANewOneStarts()
    {
        Start(Monsters(2));
        var (first, second) = (Fight.Fighters[0].Id, Fight.Fighters[1].Id);
        Change(0, null, [], second);
        Mark(Loot(first, rolls: [3]), Loot(second, rolls: [4]));
        var marks = Fight.LootMarks;

        Change(0, null, States());
        Add(Monsters(1));
        Start(Monsters(3));
        _session.EndFight(_encounter, Now);
        Assert.Equal(marks, Fight.LootMarks);

        Mark(Loot(first, isHandedOut: true));
        _session.ReopenFight(_encounter, Now);
        Assert.Equal([true, false], Fight.LootMarks.Select(mark => mark.IsHandedOut));

        _session.EndFight(_encounter, Now);
        _session.StartNewFight(_encounter, [Monsters(1)], Now);
        Assert.Empty(Fight.LootMarks);
    }

    [Fact]
    public void RefusesLootOfAStrangerAndTheSameItemTwice()
    {
        Assert.Throws<DomainException>(() => Mark(Loot(FighterId.New(), rolls: [1])));
        Start(Monsters(1));
        var id = Fight.Fighters[0].Id;

        Assert.Throws<DomainException>(() => Mark(Loot(FighterId.New(), rolls: [1])));
        Assert.Throws<DomainException>(() => Mark(Loot(id, rolls: [1]), Loot(id, rolls: [2])));
        Assert.Empty(Fight.LootMarks);
    }

    [Fact]
    public void LimitsALootMarkAndTheMarksOfAFight()
    {
        Start(Monsters(50));
        var id = Fight.Fighters[0].Id;

        Assert.Throws<DomainException>(() => Loot(id, number: 0));
        Assert.Throws<DomainException>(() => Loot(id, number: LootMark.MaxNumber + 1));
        Assert.Throws<DomainException>(() => Loot(id, rolls: [.. Enumerable.Repeat(1, LootMark.MaxRolls + 1)]));
        Assert.Throws<DomainException>(() => Loot(id, rolls: [LootMark.MaxRoll + 1]));
        Assert.Throws<DomainException>(() => Loot(id, rolls: [-LootMark.MaxRoll - 1]));
        Assert.Throws<DomainException>(() => Loot(id, characterId: CharacterId.New()));

        LootMark[] many =
        [
            .. Fight.Fighters.SelectMany(fighter => Enumerable.Range(1, SessionFight.MaxLootMarks / 50)
                .Select(number => Loot(fighter.Id, number, [1]))),
        ];
        Mark(many);
        Assert.Throws<DomainException>(() => Mark(Loot(id, number: LootMark.MaxNumber, rolls: [1])));
        Assert.Equal(SessionFight.MaxLootMarks, Fight.LootMarks.Count);
    }

    [Fact]
    public void KeepsTheHandedOutMarkWhenTwoItemsGetTheSameEntry()
    {
        var replacement = CompendiumEntryId.From("dnd-2024:item:cord");
        Start(Monsters(1));
        var id = Fight.Fighters[0].Id;
        Mark(
            new LootMark(id, LootItem.OfEntry(CompendiumEntryId.From("dnd-2024:item:rope")), 1, [2], isHandedOut: false, null),
            new LootMark(id, LootItem.OfEntry(replacement), 1, [5], isHandedOut: true, null));

        _session.MapEntryReferences((_, _, value, _) => value.Replace("item:rope", "item:cord", StringComparison.Ordinal));

        var mark = Assert.Single(Fight.LootMarks);
        Assert.Equal((LootItem.OfEntry(replacement), true), (mark.Item, mark.IsHandedOut));
    }

    [Fact]
    public void AFighterKnowsWhereItComesFrom()
    {
        var (guard, vex) = (StatblockId.New(), ArticleId.New());
        Start(
            Character("Mira"),
            Monsters(1),
            Contender.Of(
                new Combatant(CombatantId.New(), "Guard", CombatantSource.OfStatblock(guard), CombatantSide.Ally, 1, []),
                null,
                FighterValues.Unknown),
            Npc("Vex", vex));

        Assert.Equal(
            [null, CombatantSource.OfEntry(Goblin), CombatantSource.OfStatblock(guard), CombatantSource.OfNpc(vex)],
            Fight.Fighters.Select(fighter => fighter.Source));
    }

    private static LootMark Loot(
        FighterId fighter,
        int number = 1,
        int[]? rolls = null,
        bool isHandedOut = false,
        CharacterId? characterId = null) =>
        new(fighter, LootItem.OfText("2d6 gold"), number, rolls ?? [], isHandedOut, characterId);

    private void Mark(params LootMark[] marks) => _session.MarkLoot(_encounter, marks, Now);

    private static SessionPathStep Note(string text) => new(SessionPathStepId.New(), null, text, Now);

    private static Combatant Goblins(int quantity, CombatantSide side = CombatantSide.Enemy) =>
        new(CombatantId.New(), "Goblin", CombatantSource.OfEntry(Goblin), side, quantity, []);

    private static Contender Monsters(int quantity, CombatantSide side = CombatantSide.Enemy) =>
        Contender.Of(Goblins(quantity, side), null, GoblinValues);

    private static Contender Npc(string name, ArticleId? id = null, CombatantSide side = CombatantSide.Enemy) =>
        Contender.Of(
            new Combatant(CombatantId.New(), name, CombatantSource.OfNpc(id ?? ArticleId.New()), side, 1, []),
            null,
            FighterValues.Unknown);

    private static Contender Trap(int? initiative = null) =>
        Contender.Of(
            new EncounterHazard(
                HazardId.New(), "Snare", CompendiumEntryId.From("sample:snare:snare"), 1, note: null, initiative, level: null),
            FighterValues.Unknown);

    private void Start(params Contender[] contenders) => _session.StartFight(_encounter, contenders, Now);

    private void Add(params Contender[] contenders) => _session.AddFighters(_encounter, contenders, Now);

    private void Change(int round, FighterId? active, IReadOnlyList<FighterState> states, params FighterId[] removed) =>
        _session.ChangeFight(_encounter, round, active, states, removed, Now);

    private Contender Character(string name) =>
        Contender.Of(CharacterFactory.InCampaign(_session.CampaignId, name), new FighterValues(3, null));

    private FighterState[] States() =>
    [
        .. Fight.Fighters.Select(fighter => new FighterState(
            fighter.Id, fighter.Initiative, fighter.MaximumHitPoints, fighter.Damage, fighter.Conditions, fighter.IsOut)),
    ];
}
