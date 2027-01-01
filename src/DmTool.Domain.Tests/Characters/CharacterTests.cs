using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Tests.RulePlugins;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly Instant Later = Now.Plus(Duration.FromHours(1));
    private static readonly CharacterCalculation Calculation = new("0.6.0", Now, "{}", new Dictionary<string, string>());

    private static readonly CharacterCalculation Current = Calculation with
    {
        ContentPacks = new Dictionary<ContentPackId, string>(),
        UsedEntries = new Dictionary<CompendiumEntryId, UsedEntry>(),
    };

    private static bool IsDue(Character character, Instant now) =>
        character.IsCalculationDue(now, RulePluginFactory.Plugin("0.6.0"), []);

    [Fact]
    public void StartsAsADraftWithoutAState()
    {
        var character = Start();

        Assert.Equal(CharacterStatus.Draft, character.Status);
        Assert.Null(character.State);
        Assert.Equal(new WorkflowDraft("creation", "class", "{}", Now), character.Draft);
    }

    [Fact]
    public void SavesStepStateAndName()
    {
        var character = Start();

        character.SaveDraft("abilities", """{"level":1}""", "  Mira ", Later);

        Assert.Equal(new WorkflowDraft("creation", "abilities", """{"level":1}""", Later), character.Draft);
        Assert.Equal("Mira", character.Name);
        Assert.Equal(Later, character.UpdatedAt);
    }

    [Fact]
    public void AnOpenWorkflowOfAFinishedCharacterLeavesTheNameAsItIs()
    {
        var character = Ready();
        character.StartWorkflow("level-up", "points", """{"level":2}""", Later);
        character.Rename("Mira the Bold", Later);

        character.SaveDraft("review", """{"level":2}""", "Mira", Later);
        character.SaveDraft("review", """{"level":2}""", null, Later);
        character.SaveDraft("review", """{"level":2}""", new string('a', Character.NameMaxLength + 1), Later);

        Assert.Equal("Mira the Bold", character.Name);

        character.CompleteWorkflow(Later);

        Assert.Equal("Mira the Bold", character.Name);
        Assert.Equal("""{"level":2}""", character.State);
    }

    [Fact]
    public void ADiscardedWorkflowKeepsTheNewName()
    {
        var character = Ready();
        character.StartWorkflow("level-up", "points", """{"level":2}""", Later);
        character.Rename("Mira the Bold", Later);

        character.DiscardWorkflow(Later);

        Assert.Equal("Mira the Bold", character.Name);
    }

    [Fact]
    public void ACharacterInCreationIsRenamedAndTheDraftStillNamesIt()
    {
        var character = Start();

        character.Rename("  Mira ", Later);

        Assert.Equal("Mira", character.Name);
        Assert.Equal(Later, character.UpdatedAt);

        character.SaveDraft("review", "{}", "Nela", Later);
        character.CompleteWorkflow(Later);

        Assert.Equal("Nela", character.Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void ARenameNeedsAName(string name)
    {
        var character = Ready();

        Assert.Throws<DomainException>(() => character.Rename(name, Later));
        Assert.Equal("Mira", character.Name);
    }

    [Fact]
    public void ARenameTakesAtMostTheLongestName()
    {
        var character = Ready();
        var longest = new string('a', Character.NameMaxLength);

        character.Rename(longest, Later);

        Assert.Throws<DomainException>(() => character.Rename(longest + "a", Later));
        Assert.Equal(longest, character.Name);
    }

    [Fact]
    public void ADeletedCharacterIsNotRenamed()
    {
        var character = Ready();
        character.Delete(Later);

        Assert.Throws<DomainException>(() => character.Rename("Nela", Later));
        Assert.Equal("Mira", character.Name);
    }

    [Fact]
    public void CompletingMovesTheDraftToTheState()
    {
        var character = Ready();

        Assert.Equal(CharacterStatus.Active, character.Status);
        Assert.Equal("""{"level":1}""", character.State);
        Assert.Null(character.Draft);
    }

    [Fact]
    public void CompletingNeedsAName()
    {
        var character = Start();

        Assert.Throws<DomainException>(() => character.CompleteWorkflow(Later));
        Assert.NotNull(character.Draft);
        Assert.Equal(CharacterStatus.Draft, character.Status);
    }

    [Fact]
    public void AnotherWorkflowKeepsTheStateUntilItIsCompleted()
    {
        var character = Ready();

        character.StartWorkflow("level-up", "points", """{"level":2}""", Later);

        Assert.Equal(CharacterStatus.Active, character.Status);
        Assert.Equal("""{"level":1}""", character.State);
        Assert.Equal("level-up", character.Draft!.WorkflowId);

        character.CompleteWorkflow(Later);

        Assert.Equal("""{"level":2}""", character.State);
    }

    [Fact]
    public void OnlyOneWorkflowIsOpenAtATime() =>
        Assert.Throws<DomainException>(() => Start().StartWorkflow("level-up", "points", "{}", Later));

    [Fact]
    public void WithoutAnOpenWorkflowNothingIsSavedOrCompleted()
    {
        var character = Ready();

        Assert.Throws<DomainException>(() => character.SaveDraft("class", "{}", "Mira", Later));
        Assert.Throws<DomainException>(() => character.CompleteWorkflow(Later));
        Assert.Throws<DomainException>(() => character.RequireDraft());
    }

    [Fact]
    public void OnlyAFinishedCharacterStartsAnotherWorkflow()
    {
        var unfinished = new Character(
            CharacterId.New(), UserId.New(), RuleSystemCatalog.DnD2024, null, CharacterStatus.Draft, null, null, StateVersions.Current, [], null, null, Now, null, null);

        Assert.Throws<DomainException>(() => unfinished.RequireFinishedState());
        Assert.Throws<DomainException>(() => unfinished.StartWorkflow("level-up", "points", "{}", Later));
        Assert.Equal("""{"level":1}""", Ready().RequireFinishedState());
    }

    [Fact]
    public void RefusesANameOrStateThatIsTooLong()
    {
        var character = Start();

        Assert.Throws<DomainException>(() =>
            character.SaveDraft("class", "{}", new string('a', Character.NameMaxLength + 1), Later));
        Assert.Throws<DomainException>(() =>
            character.SaveDraft("class", new string('a', Character.StateMaxLength + 1), null, Later));
    }

    [Fact]
    public void ADeletedCharacterChangesOnlyAfterItIsRestored()
    {
        var character = Start();

        character.Delete(Later);

        Assert.True(character.IsDeleted);
        Assert.Throws<DomainException>(() => character.SaveDraft("class", "{}", null, Later));

        character.Restore(Later);
        character.SaveDraft("background", "{}", null, Later);

        Assert.False(character.IsDeleted);
        Assert.Equal("background", character.Draft!.StepId);
    }

    [Theory]
    [InlineData(CharacterStatus.Dead)]
    [InlineData(CharacterStatus.Retired)]
    [InlineData(CharacterStatus.Active)]
    public void AFinishedCharacterChangesItsStatus(CharacterStatus status)
    {
        var character = Ready();

        character.ChangeStatus(status, Later);

        Assert.Equal(status, character.Status);
        Assert.Equal(Later, character.UpdatedAt);
    }

    [Fact]
    public void RefusesAStatusThatCannotBeSet()
    {
        Assert.Throws<DomainException>(() => Ready().ChangeStatus(CharacterStatus.Draft, Later));
        Assert.Throws<DomainException>(() => Ready().ChangeStatus((CharacterStatus)99, Later));
        Assert.Throws<DomainException>(() => Start().ChangeStatus(CharacterStatus.Dead, Later));
    }

    [Fact]
    public void OnlyAnActiveCharacterStartsAWorkflow()
    {
        var character = Ready();
        character.ChangeStatus(CharacterStatus.Dead, Later);

        Assert.Throws<DomainException>(() => character.StartWorkflow("level-up", "points", "{}", Later));
    }

    [Fact]
    public void FinishingAnOpenWorkflowKeepsTheStatus()
    {
        var character = Ready();
        character.StartWorkflow("level-up", "points", "{}", Later);
        character.ChangeStatus(CharacterStatus.Retired, Later);

        character.CompleteWorkflow(Later);

        Assert.Equal(CharacterStatus.Retired, character.Status);
    }

    [Fact]
    public void AnOwnCharacterStartsWithoutACampaign()
    {
        var character = Character.Start(null, UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, Now);

        Assert.Null(character.CampaignId);
        Assert.Empty(character.Assignments);
    }

    [Fact]
    public void AMoveEndsTheCurrentAssignmentAndKeepsItAsHistory()
    {
        var character = Ready();
        var first = character.CampaignId!.Value;
        var second = CampaignId.New();

        character.AssignTo(second, RuleSystemCatalog.DnD2024, 1, Later);

        Assert.Equal(second, character.CampaignId);
        Assert.Equal(
            [new CampaignAssignment(first, Now, Later), new CampaignAssignment(second, Later, null)],
            character.Assignments);
    }

    [Fact]
    public void AssigningToTheSameCampaignChangesNothing()
    {
        var character = Ready();

        character.AssignTo(character.CampaignId!.Value, RuleSystemCatalog.DnD2024, 1, Later);

        Assert.Equal(Now, Assert.Single(character.Assignments).AssignedAt);
        Assert.Equal(Now, character.UpdatedAt);
    }

    [Theory]
    [InlineData(CharacterStatus.Active)]
    [InlineData(CharacterStatus.Dead)]
    public void ReturningToTheCampaignThatWasLeftLastReopensItsEntry(CharacterStatus status)
    {
        var character = Ready();
        var campaign = character.CampaignId!.Value;
        character.ChangeStatus(status, Now);

        character.LeaveCampaign(Later);
        Assert.Null(character.CampaignId);
        Assert.Equal(Later, Assert.Single(character.Assignments).EndedAt);

        character.AssignTo(campaign, RuleSystemCatalog.DnD2024, 1, Later);
        Assert.Equal(new CampaignAssignment(campaign, Now, null), Assert.Single(character.Assignments));
    }

    [Fact]
    public void ALaterReturnKeepsTheGapInTheHistory()
    {
        var character = Ready();
        var campaign = character.CampaignId!.Value;
        character.LeaveCampaign(Later);
        var returned = Later.Plus(Character.ReopenPeriod).Plus(Duration.FromSeconds(1));

        character.AssignTo(campaign, RuleSystemCatalog.DnD2024, 1, returned);

        Assert.Equal(
            [new CampaignAssignment(campaign, Now, Later), new CampaignAssignment(campaign, returned, null)],
            character.Assignments);
    }

    [Fact]
    public void ADeadCharacterReturnsOnlyWithinTheReopenPeriod()
    {
        var character = Ready();
        var campaign = character.CampaignId!.Value;
        character.ChangeStatus(CharacterStatus.Dead, Now);
        character.LeaveCampaign(Later);
        var end = Later.Plus(Character.ReopenPeriod);

        Assert.Throws<DomainException>(() =>
            character.AssignTo(campaign, RuleSystemCatalog.DnD2024, 1, end.Plus(Duration.FromSeconds(1))));
        Assert.Null(character.CampaignId);

        character.AssignTo(campaign, RuleSystemCatalog.DnD2024, 1, end);
        Assert.Equal(campaign, character.CampaignId);
    }

    [Fact]
    public void RefusesAnAssignmentOfAnotherSystemOrOfADeadCharacter()
    {
        Assert.Throws<DomainException>(() => Ready().AssignTo(CampaignId.New(), RuleSystemId.From("mausritter"), 1, Later));

        var dead = Ready();
        dead.ChangeStatus(CharacterStatus.Dead, Later);
        Assert.Throws<DomainException>(() => dead.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Later));
        Assert.NotNull(dead.CampaignId);
    }

    [Fact]
    public void OnlyACharacterInACampaignLeavesIt()
    {
        var character = Ready();
        character.LeaveCampaign(Later);

        Assert.Throws<DomainException>(() => character.LeaveCampaign(Later));
    }

    [Fact]
    public void ACharacterWithoutAnOwnerStaysInItsCampaign()
    {
        var character = ForCampaign(null);

        Assert.Throws<DomainException>(() => character.LeaveCampaign(Later));
        Assert.Throws<DomainException>(() => character.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Later));
    }

    [Fact]
    public void ACharacterOfTheCampaignIsGivenAwayAndTakenBack()
    {
        var player = UserId.New();
        var character = ForCampaign(null);

        character.ChangeOwner(player, Later);
        Assert.Equal(player, character.OwnerId);

        character.ChangeOwner(null, Later);
        Assert.Null(character.OwnerId);
    }

    [Fact]
    public void TheOwnerOfAPlayersOwnCharacterNeverChanges()
    {
        var moved = ForCampaign(UserId.New());
        moved.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Later);

        Assert.Throws<DomainException>(() => Ready().ChangeOwner(UserId.New(), Later));
        Assert.Throws<DomainException>(() => moved.ChangeOwner(UserId.New(), Later));
    }

    [Fact]
    public void AMoveToAnotherCampaignMakesItThePlayersOwnForGood()
    {
        var character = ForCampaign(UserId.New());
        var campaign = character.CampaignId!.Value;

        character.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Later);
        character.AssignTo(campaign, RuleSystemCatalog.DnD2024, 1, Later);

        Assert.False(character.CanChangeOwner);
        Assert.Throws<DomainException>(() => character.ChangeOwner(UserId.New(), Later));
    }

    [Fact]
    public void LeavingAndReturningKeepsTheOwnerChangeable()
    {
        var character = ForCampaign(UserId.New());
        var campaign = character.CampaignId!.Value;

        character.LeaveCampaign(Later);
        character.AssignTo(campaign, RuleSystemCatalog.DnD2024, 1, Later.Plus(Duration.FromDays(30)));

        Assert.True(character.CanChangeOwner);
    }

    [Fact]
    public void ATransferCopiesTheFinishedCharacterAndLeavesTheOriginalAlone()
    {
        var character = Ready();
        var source = character.CampaignId!.Value;
        var target = CampaignId.New();
        character.StartWorkflow("level-up", "points", """{"level":2}""", Now);
        character.ChangeStatus(CharacterStatus.Dead, Now);

        var copy = character.TransferTo(target, RuleSystemCatalog.DnD2024, 1, Later);

        Assert.NotEqual(character.Id, copy.Id);
        Assert.Equal(("Mira", """{"level":1}""", CharacterStatus.Active), (copy.Name, copy.State, copy.Status));
        Assert.Null(copy.Draft);
        Assert.Equal(character.OwnerId, copy.OwnerId);
        Assert.Null(copy.CreatedForCampaignId);
        Assert.Equal(new CharacterOrigin(character.Id, source, Later), copy.Origin);
        Assert.Equal([new CampaignAssignment(target, Later, null)], copy.Assignments);
        Assert.Equal((source, CharacterStatus.Dead, Now), (character.CampaignId, character.Status, character.UpdatedAt));
        Assert.NotNull(character.Draft);
    }

    [Fact]
    public void ATransferredCharacterWithoutAnOwnerBelongsToTheTarget()
    {
        var character = ForCampaign(null);
        Finish(character);
        var target = CampaignId.New();

        Assert.Equal(target, character.TransferTo(target, RuleSystemCatalog.DnD2024, 1, Later).CreatedForCampaignId);
    }

    [Fact]
    public void PlayValuesChangedDuringAWorkflowSurviveItsCompletion()
    {
        var character = Ready();
        character.StartWorkflow("level-up", "hit-points", """{"level":2}""", Now);

        character.ChangePlay("""{"used":{"hitPoints":4}}""", Later);
        character.CompleteWorkflow(Later);

        Assert.Equal("""{"level":2}""", character.State);
        Assert.Equal("""{"used":{"hitPoints":4}}""", character.Play);
    }

    [Fact]
    public void OnlyAFinishedCharacterHasPlayValuesAndACalculation()
    {
        var character = Start();

        Assert.Throws<DomainException>(() => character.ChangePlay("{}", Later));
        Assert.Throws<DomainException>(() => character.RecordCalculation(Calculation));
        Assert.Throws<DomainException>(() =>
            Ready().ChangePlay(new string('x', Character.PlayMaxLength + 1), Later));
    }

    [Fact]
    public void DiscardingAWorkflowKeepsTheFinishedCharacter()
    {
        var character = Ready();
        character.StartWorkflow("level-up", "hit-points", """{"level":2}""", Now);

        character.DiscardWorkflow(Later);

        Assert.Null(character.Draft);
        Assert.Equal("""{"level":1}""", character.State);
        Assert.Throws<DomainException>(() => character.DiscardWorkflow(Later));
        var unfinished = Assert.Throws<DomainException>(() => Start().DiscardWorkflow(Later));
        Assert.Contains("creation of this character is not finished", unfinished.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void AFailedCalculationIsDueAgainAfterAPause()
    {
        var character = Ready();

        character.RecordFailedCalculation(Now);

        Assert.Null(character.Calculation);
        Assert.False(IsDue(character, Now + Character.CalculationRetryPause - Duration.Epsilon));
        Assert.True(IsDue(character, Now + Character.CalculationRetryPause));
        character.RecordCalculation(Current);
        Assert.Null(character.CalculationFailedAt);
        Assert.False(IsDue(character, Now + Character.CalculationRetryPause));
    }

    [Fact]
    public void AMissingOrOutdatedCalculationIsDue()
    {
        var character = Ready();

        Assert.True(IsDue(character, Later));
        character.RecordCalculation(Current);
        Assert.False(IsDue(character, Later));
        character.RecordCalculation(Current with { PluginVersion = "0.5.0" });
        Assert.True(IsDue(character, Later));
        Assert.False(IsDue(Start(), Later));
        character.Delete(Later);
        Assert.False(IsDue(character, Later));
    }

    [Fact]
    public void AFailedCalculationKeepsTheFormerValuesAsOutOfDate()
    {
        var character = Ready();
        character.RecordCalculation(Current);

        character.RecordFailedCalculation(Now);

        Assert.Equal(Calculation.Stats, character.Calculation!.Stats);
        Assert.True(character.Calculation.IsMarkedOutdated);
        var copy = character.TransferTo(CampaignId.New(), character.RuleSystemId, 1, Later);
        Assert.Equal(Now, copy.CalculationFailedAt);
    }

    [Fact]
    public void ATransferCopiesPlayValuesAndCalculation()
    {
        var character = Ready();
        character.ChangePlay("{}", Later);
        character.RecordCalculation(Calculation);

        var copy = character.TransferTo(CampaignId.New(), character.RuleSystemId, 1, Later);

        Assert.Equal("{}", copy.Play);
        Assert.Equal(Calculation, copy.Calculation);
    }

    [Fact]
    public void TheCharacterOfAnNpcStaysWithItsArticle()
    {
        var article = ArticleId.New();
        var character = Character.StartForNpc(
            article, CampaignId.New(), RuleSystemId.From("dnd-2024"), "Old Marta", "create", "class", "{}", StateVersions.Current, Now);

        Assert.Equal(article, character.NpcArticleId);
        Assert.Equal("Old Marta", character.Name);
        Assert.Null(character.OwnerId);
        Assert.False(character.CanChangeOwner);
        Assert.Throws<DomainException>(() => character.ChangeOwner(UserId.New(), Later));
        Assert.Throws<DomainException>(() => character.AssignTo(CampaignId.New(), character.RuleSystemId, 1, Later));
        Assert.Throws<DomainException>(() => character.LeaveCampaign(Later));

        character.CompleteWorkflow(Later);

        Assert.Throws<DomainException>(() => character.TransferTo(CampaignId.New(), character.RuleSystemId, 1, Later));
    }

    [Fact]
    public void AnNpcJoinsTheGroupAndReturnsAsTheSameCharacter()
    {
        var gameMaster = UserId.New();
        var npc = FinishedNpc();
        var (id, article, campaign) = (npc.Id, npc.NpcArticleId, npc.CampaignId);
        npc.ChangePlay("""{"used":{"hitPoints":4}}""", Now);

        npc.JoinGroup(ownerId: null, Later);

        Assert.Equal((null, article, null), (npc.NpcArticleId, npc.CompanionArticleId, npc.OwnerId));
        Assert.True(npc.CanChangeOwner);
        Assert.Throws<DomainException>(() => npc.JoinGroup(null, Later));

        npc.ReturnToNpc(gameMaster, Later);

        Assert.Equal((id, article, null, campaign), (npc.Id, npc.NpcArticleId, npc.CompanionArticleId, npc.CampaignId));
        Assert.Equal("""{"used":{"hitPoints":4}}""", npc.Play);
        Assert.Throws<DomainException>(() => npc.ReturnToNpc(gameMaster, Later));
    }

    [Fact]
    public void OnlyThePlayerDecidesThatTheirCharacterBecomesAnNpcAgain()
    {
        var (gameMaster, player) = (UserId.New(), UserId.New());
        var npc = FinishedNpc();
        npc.JoinGroup(player, Later);

        Assert.False(npc.CanChangeOwner);
        Assert.Throws<DomainException>(() => npc.ChangeOwner(null, Later));
        Assert.Throws<DomainException>(() => npc.AnswerNpcReturn(player, agrees: true, Later));

        npc.ReturnToNpc(gameMaster, Later);

        Assert.Equal((player, Later), (npc.OwnerId, npc.NpcReturnRequestedAt));
        Assert.Throws<DomainException>(() => npc.AnswerNpcReturn(gameMaster, agrees: true, Later));

        npc.AnswerNpcReturn(player, agrees: false, Later);

        Assert.Equal((player, null), (npc.OwnerId, npc.NpcReturnRequestedAt));

        npc.ReturnToNpc(gameMaster, Later);
        npc.WithdrawNpcReturn(Later);

        Assert.Throws<DomainException>(() => npc.AnswerNpcReturn(player, agrees: true, Later));

        npc.ReturnToNpc(gameMaster, Later);
        npc.AnswerNpcReturn(player, agrees: true, Later);

        Assert.Equal((null, null, false), (npc.OwnerId, npc.NpcReturnRequestedAt, npc.IsCompanion));
        Assert.NotNull(npc.NpcArticleId);
    }

    [Fact]
    public void ACompanionStaysInTheCampaignOfItsArticleAndACopyIsNoCompanion()
    {
        var npc = FinishedNpc();
        npc.JoinGroup(UserId.New(), Later);

        Assert.Throws<DomainException>(() => npc.LeaveCampaign(Later));
        Assert.Throws<DomainException>(() => npc.AssignTo(CampaignId.New(), npc.RuleSystemId, 1, Later));
        Assert.False(npc.TransferTo(CampaignId.New(), npc.RuleSystemId, 1, Later).IsCompanion);
    }

    [Fact]
    public void ADraftOfAnNpcDoesNotJoinTheGroup()
    {
        var draft = Character.StartForNpc(
            ArticleId.New(), CampaignId.New(), RuleSystemCatalog.DnD2024, "Old Marta", "create", "class", "{}", StateVersions.Current, Now);

        Assert.Throws<DomainException>(() => draft.JoinGroup(null, Later));
    }

    private static Character FinishedNpc()
    {
        var npc = Character.StartForNpc(
            ArticleId.New(), CampaignId.New(), RuleSystemCatalog.DnD2024, "Old Marta", "create", "class", "{}", StateVersions.Current, Now);
        npc.CompleteWorkflow(Now);
        return npc;
    }

    [Fact]
    public void RefusesATransferThatMakesNoSense()
    {
        var left = Ready();
        left.LeaveCampaign(Later);

        Assert.Throws<DomainException>(() => Start().TransferTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Later));
        Assert.Throws<DomainException>(() => left.TransferTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Later));
        Assert.Throws<DomainException>(() => Ready().TransferTo(CampaignId.New(), RuleSystemId.From("mausritter"), 1, Later));
        var ready = Ready();
        Assert.Throws<DomainException>(() => ready.TransferTo(ready.CampaignId!.Value, RuleSystemCatalog.DnD2024, 1, Later));
    }

    [Fact]
    public void PicturesAreChangedAndRemoved()
    {
        var character = Ready();
        var images = new CharacterImages(ImageId.New(), ImageId.New());

        character.ChangeImages(images, Later);

        Assert.Equal((images, Later), (character.Images, character.UpdatedAt));

        character.ChangeImages(CharacterImages.None, Later);

        Assert.Equal(CharacterImages.None, character.Images);
    }

    [Fact]
    public void ADraftAndTheCharacterOfAnNpcTakePictures()
    {
        var images = new CharacterImages(ImageId.New(), null);
        var draft = Start();
        var npc = Character.StartForNpc(
            ArticleId.New(), CampaignId.New(), RuleSystemCatalog.DnD2024, "Old Marta", "create", "class", "{}", StateVersions.Current, Now);

        draft.ChangeImages(images, Later);
        npc.ChangeImages(images, Later);

        Assert.Equal((images, images), (draft.Images, npc.Images));
    }

    [Fact]
    public void ADeletedCharacterTakesNoPictures()
    {
        var character = Ready();
        character.Delete(Later);

        Assert.Throws<DomainException>(() => character.ChangeImages(new CharacterImages(ImageId.New(), null), Later));
    }

    [Fact]
    public void ATransferCopiesThePicturesAndTheCopyChangesItsOwn()
    {
        var character = Ready();
        var images = new CharacterImages(ImageId.New(), ImageId.New());
        character.ChangeImages(images, Later);

        var copy = character.TransferTo(CampaignId.New(), character.RuleSystemId, 1, Later);

        Assert.Equal(images, copy.Images);

        copy.ChangeImages(CharacterImages.None, Later);

        Assert.Equal(images, character.Images);
    }

    [Fact]
    public void ChangingChoicesReplacesTheFinishedState()
    {
        var character = Ready();

        character.ChangeChoices("""{"level":2}""", Later);

        Assert.Equal(("""{"level":2}""", Later), (character.State, character.UpdatedAt));
    }

    [Theory]
    [InlineData("deleted", "The character has been deleted.")]
    [InlineData("unfinished", "Finish creating this character first.")]
    [InlineData("workflow", "Finish the open workflow of this character first.")]
    [InlineData("dead", "Set this character to active first.")]
    [InlineData("retired", "Set this character to active first.")]
    [InlineData(
        "hold", "This character has not been migrated to the current version of its rule system, so its choices are locked.")]
    public void ChoicesDoNotChangeWhenTheCharacterCannot(string reason, string message)
    {
        var character = reason == "unfinished" ? Start() : Ready();
        switch (reason)
        {
            case "deleted":
                character.Delete(Later);
                break;
            case "workflow":
                character.StartWorkflow("level-up", "points", "{}", Later);
                break;
            case "dead":
                character.ChangeStatus(CharacterStatus.Dead, Later);
                break;
            case "retired":
                character.ChangeStatus(CharacterStatus.Retired, Later);
                break;
            case "hold":
                character.HoldMigration(new MigrationHold(PluginVersion.From("9.0.0"), MigrationHoldReason.Failed, Now));
                break;
        }

        var state = character.State;

        var refused = Assert.Throws<DomainException>(() => character.ChangeChoices("""{"level":2}""", Later));

        Assert.Equal(message, refused.Message);
        Assert.Equal(state, character.State);
    }

    private static Character ForCampaign(UserId? owner) =>
        Character.StartForCampaign(CampaignId.New(), owner, RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, Now);

    private static void Finish(Character character)
    {
        character.SaveDraft("review", """{"level":1}""", "Mira", Now);
        character.CompleteWorkflow(Now);
    }

    private static Character Start() =>
        Character.Start(CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, Now);

    private static Character Ready()
    {
        var character = Start();
        Finish(character);
        return character;
    }
}
