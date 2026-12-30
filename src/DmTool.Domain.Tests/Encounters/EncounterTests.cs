using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Encounters;

public sealed class EncounterTests
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly CampaignId Campaign = CampaignId.New();

    private readonly Character _active = CharacterFactory.InCampaign(Campaign, "Mira");
    private readonly Character _dead = CharacterFactory.InCampaign(Campaign, "Tom", status: CharacterStatus.Dead);
    private readonly Character _retired = CharacterFactory.InCampaign(Campaign, "Ada", status: CharacterStatus.Retired);
    private readonly Character _draft = CharacterFactory.InCampaign(Campaign, "Nia", status: CharacterStatus.Draft);
    private readonly Character _elsewhere = CharacterFactory.InCampaign(CampaignId.New(), "Rik");

    private Character[] Everybody => [_active, _dead, _retired, _draft, _elsewhere];

    [Fact]
    public void EveryActiveCharacterTakesPartByDefault()
    {
        var encounter = Create();

        Assert.True(encounter.UsesActiveParty);
        Assert.Equal([_active], encounter.ParticipantsAmong(Everybody));
        Assert.Equal([_active, _dead, _retired], encounter.PartyAmong(Everybody));
    }

    [Fact]
    public void OnlyChosenCharactersOfTheCampaignTakePart()
    {
        var encounter = Create();

        encounter.ChangeParticipants([_dead.Id, _dead.Id, _draft.Id, _elsewhere.Id], Now);

        Assert.Equal([_dead], encounter.ParticipantsAmong(Everybody));
        Assert.Equal(3, encounter.ParticipantIds!.Count);
    }

    [Fact]
    public void NobodyChosenIsNotTheActiveParty()
    {
        var encounter = Create();

        encounter.ChangeParticipants([], Now);
        Assert.Empty(encounter.ParticipantsAmong(Everybody));

        encounter.ChangeParticipants(null, Now);
        Assert.Equal([_active], encounter.ParticipantsAmong(Everybody));
    }

    [Fact]
    public void KeepsTheFirstTimeItWasPlayedUntilItIsUnmarked()
    {
        var encounter = Create();
        var later = Now + Duration.FromHours(1);

        encounter.MarkPlayed(Now, Now);
        encounter.MarkPlayed(later, later);
        Assert.Equal((true, Now), (encounter.IsPlayed, encounter.PlayedAt));

        encounter.MarkUnplayed(later);
        Assert.Equal((false, null), (encounter.IsPlayed, encounter.PlayedAt));

        encounter.MarkPlayed(later, later);
        Assert.Equal(later, encounter.PlayedAt);
    }

    [Fact]
    public void TakesThePlayedMarkBackOnlyForTheFightThatSetIt()
    {
        var encounter = Create();
        encounter.MarkPlayed(Now, Now);

        var later = Now + Duration.FromHours(1);

        encounter.TakeBackPlayed(later, null, Now);
        Assert.Equal(Now, encounter.PlayedAt);

        encounter.TakeBackPlayed(Now, later, Now);
        Assert.Equal(later, encounter.PlayedAt);

        encounter.TakeBackPlayed(later, null, Now);
        Assert.False(encounter.IsPlayed);
    }

    [Fact]
    public void ADeletedEncounterCannotBeMarkedAsPlayed()
    {
        var encounter = Create();
        encounter.Delete(Now);

        Assert.Throws<DomainException>(() => encounter.MarkPlayed(Now, Now));
        Assert.Throws<DomainException>(() => encounter.MarkUnplayed(Now));
        Assert.Throws<DomainException>(() => encounter.TakeBackPlayed(Now, null, Now));
    }

    [Fact]
    public void ADeletedCharacterDoesNotTakePart()
    {
        _active.Delete(Now);

        Assert.Empty(Create().ParticipantsAmong(Everybody));
    }

    [Fact]
    public void AlliesAreNoOpponents()
    {
        var encounter = Create();
        var enemy = Row(CombatantSide.Enemy);

        encounter.ChangeCombatants([enemy, Row(CombatantSide.Ally)], Now);

        Assert.Equal([enemy], encounter.OpponentsBeside([]));
    }

    [Fact]
    public void RefusesTooManyOrRepeatedCombatants()
    {
        var encounter = Create();
        var row = Row(CombatantSide.Enemy);

        Assert.Throws<DomainException>(() => encounter.ChangeCombatants([row, row], Now));
        Assert.Throws<DomainException>(() => encounter.ChangeCombatants(
            [.. Enumerable.Range(0, Encounter.MaxCombatants + 1).Select(_ => Row(CombatantSide.Enemy))], Now));
        Assert.Throws<DomainException>(() => encounter.ChangeParticipants(
            [.. Enumerable.Range(0, Encounter.MaxParticipants + 1).Select(_ => CharacterId.New())], Now));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(Combatant.MaxQuantity + 1)]
    public void RefusesAnInvalidQuantity(int quantity) =>
        Assert.Throws<DomainException>(() => Row(CombatantSide.Enemy, quantity));

    [Fact]
    public void AnNpcTakesPartOnce()
    {
        var npc = CombatantSource.OfNpc(ArticleId.New());

        Assert.Equal(1, new Combatant(CombatantId.New(), "Vex", npc, CombatantSide.Ally, 1, []).Quantity);
        Assert.Throws<DomainException>(() => new Combatant(CombatantId.New(), "Vex", npc, CombatantSide.Ally, 2, []));
    }

    [Fact]
    public void RefusesTheSameNpcInTwoRows()
    {
        var encounter = Create();
        var npcId = ArticleId.New();
        var vex = Npc(npcId, CombatantSide.Ally);

        Assert.Throws<DomainException>(() => encounter.ChangeCombatants([vex, Npc(npcId, CombatantSide.Enemy)], Now));
        Assert.Empty(encounter.Combatants);

        encounter.ChangeCombatants([vex, Npc(ArticleId.New(), CombatantSide.Enemy), Row(CombatantSide.Enemy)], Now);
        Assert.Equal(3, encounter.Combatants.Count);
    }

    [Fact]
    public void RefusesAnUnknownSideAnEmptyNameAndTooMuchLoot()
    {
        var source = CombatantSource.OfStatblock(StatblockId.New());
        var loot = Enumerable.Repeat(new CombatantLoot(LootItem.OfText("Gold")), Combatant.MaxLoot + 1).ToArray();

        Assert.Throws<DomainException>(() => new Combatant(CombatantId.New(), "Guard", source, (CombatantSide)7, 1, []));
        Assert.Throws<DomainException>(() => new Combatant(CombatantId.New(), " ", source, CombatantSide.Enemy, 1, []));
        Assert.Throws<DomainException>(() => new Combatant(CombatantId.New(), "Guard", source, CombatantSide.Enemy, 1, loot));
    }

    [Fact]
    public void LootIsCarriedByEachOrBySomeAndKeepsThatWhenTheQuantityShrinks()
    {
        var gold = LootItem.OfText("Gold");

        Assert.Null(new CombatantLoot(gold).Carriers);
        Assert.Equal(Combatant.MaxQuantity, new CombatantLoot(gold, Combatant.MaxQuantity).Carriers);
        Assert.Throws<DomainException>(() => new CombatantLoot(gold, 0));
        Assert.Throws<DomainException>(() => new CombatantLoot(gold, Combatant.MaxQuantity + 1));

        var row = new Combatant(
            CombatantId.New(), "Guard", CombatantSource.OfStatblock(StatblockId.New()), CombatantSide.Enemy, 3,
            [new CombatantLoot(gold, 3)]);
        Assert.Equal(3, Assert.Single(row.WithQuantity(1).Loot).Carriers);
    }

    [Fact]
    public void LinksAndUnlinks()
    {
        var (scene, session) = (ArticleId.New(), SessionId.New());
        var encounter = Encounter.Create(Campaign, " Ambush ", [scene], null, Now);
        encounter.LinkSession(session, Now);

        Assert.Equal(("Ambush", session), (encounter.Title, encounter.SessionId));
        Assert.Equal([scene], encounter.SceneIds);

        encounter.UnassignScene(scene, Now);
        encounter.LinkSession(null, Now);

        Assert.Empty(encounter.SceneIds);
        Assert.Null(encounter.SessionId);
    }

    [Fact]
    public void BelongsToEverySceneOnce()
    {
        var (first, second) = (ArticleId.New(), ArticleId.New());
        var encounter = Create();

        encounter.AssignScene(first, Now);
        encounter.AssignScene(second, Now);
        encounter.AssignScene(first, Now);

        Assert.Equal([first, second], encounter.SceneIds);

        encounter.UnassignScene(first, Now);
        encounter.UnassignScene(first, Now);

        Assert.Equal([second], encounter.SceneIds);

        encounter.ChangeScenes([first, first, second], Now);

        Assert.Equal([first, second], encounter.SceneIds);
    }

    [Fact]
    public void BelongsToALimitedNumberOfScenes()
    {
        ArticleId[] scenes = [.. Enumerable.Range(0, Encounter.MaxScenes).Select(_ => ArticleId.New())];
        var encounter = Encounter.Create(Campaign, "Ambush", scenes, null, Now);

        Assert.Throws<DomainException>(() => encounter.AssignScene(ArticleId.New(), Now));
        Assert.Throws<DomainException>(
            () => Encounter.Create(Campaign, "Ambush", [.. scenes, ArticleId.New()], null, Now));
        Assert.Equal(scenes, encounter.SceneIds);
    }

    [Theory]
    [InlineData("A", "D", "D B C")]
    [InlineData("B", "D", "A D C")]
    [InlineData("A", null, "B C")]
    [InlineData("A", "C", "C B")]
    [InlineData("C", "C", "A B C")]
    [InlineData("A", "A", "A B C")]
    [InlineData(null, "D", "A B C D")]
    [InlineData(null, null, "A B C")]
    public void AReplacedSceneLeavesTheOthers(string? shown, string? next, string expected)
    {
        var scenes = new[] { "A", "B", "C", "D" }.ToDictionary(name => name, _ => ArticleId.New());
        var encounter = Encounter.Create(Campaign, "Ambush", [scenes["A"], scenes["B"], scenes["C"]], null, Now);

        encounter.ReplaceScene(
            shown is null ? null : scenes[shown], next is null ? null : scenes[next], Now);

        Assert.Equal(expected.Split(' ').Select(name => scenes[name]), encounter.SceneIds);
    }

    [Fact]
    public void ADeletedEncounterChangesOnlyAfterItIsRestored()
    {
        var encounter = Create();
        encounter.Delete(Now);

        Assert.Throws<DomainException>(() => encounter.Rename("Trap", Now));
        Assert.Throws<DomainException>(() => encounter.ChangeCombatants([], Now));
        Assert.Throws<DomainException>(() => encounter.ChangeParticipants(null, Now));
        Assert.Throws<DomainException>(() => encounter.AssignScene(ArticleId.New(), Now));
        Assert.Throws<DomainException>(() => encounter.UnassignScene(ArticleId.New(), Now));
        Assert.Throws<DomainException>(() => encounter.ChangeScenes([], Now));
        Assert.Throws<DomainException>(() => encounter.ReplaceScene(null, null, Now));
        Assert.Throws<DomainException>(() => encounter.LinkSession(null, Now));
        Assert.Throws<DomainException>(() => encounter.Delete(Now));

        encounter.Restore(Now);
        encounter.Rename("Trap", Now);

        Assert.Equal("Trap", encounter.Title);
    }

    [Fact]
    public void NeedsATitle()
    {
        Assert.Throws<DomainException>(() => Encounter.Create(Campaign, " ", [], null, Now));
        Assert.Throws<DomainException>(() => Create().Rename(new string('a', Encounter.TitleMaxLength + 1), Now));
    }

    [Fact]
    public void ListsEveryHazardOnceAndAtMostFifty()
    {
        var encounter = Create();
        var hazard = Hazard();

        encounter.ChangeHazards([hazard, Hazard()], Now);

        Assert.Equal(2, encounter.Hazards.Count);
        Assert.Throws<DomainException>(() => encounter.ChangeHazards([hazard, hazard], Now));
        Assert.Throws<DomainException>(
            () => encounter.ChangeHazards([.. Enumerable.Range(0, 51).Select(_ => Hazard())], Now));
        encounter.Delete(Now);
        Assert.Throws<DomainException>(() => encounter.ChangeHazards([], Now));
    }

    [Theory]
    [InlineData(0, null, null, null)]
    [InlineData(51, null, null, null)]
    [InlineData(1, 2001, null, null)]
    [InlineData(1, null, 1001, null)]
    [InlineData(1, null, null, -1)]
    public void RefusesAHazardOutOfItsLimits(int quantity, int? noteLength, int? initiative, int? level) =>
        Assert.Throws<DomainException>(() => Hazard(
            quantity, noteLength is { } length ? new string('x', length) : null, initiative, level));

    private static EncounterHazard Hazard(int quantity = 1, string? note = null, int? initiative = null, int? level = null) =>
        new(HazardId.New(), "Pit", CompendiumEntryId.From("dnd-2024:snare:pit"), quantity, note, initiative, level);

    private static Encounter Create() => Encounter.Create(Campaign, "Ambush", [], null, Now);

    private static Combatant Npc(ArticleId id, CombatantSide side) =>
        new(CombatantId.New(), "Vex", CombatantSource.OfNpc(id), side, 1, []);

    private static Combatant Row(CombatantSide side, int quantity = 1) =>
        new(CombatantId.New(), "Guard", CombatantSource.OfStatblock(StatblockId.New()), side, quantity, []);
}
