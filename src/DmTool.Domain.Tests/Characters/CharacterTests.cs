using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly Instant Later = Now.Plus(Duration.FromHours(1));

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
    public void CompletingMovesTheDraftToTheState()
    {
        var character = Ready();

        Assert.Equal(CharacterStatus.Ready, character.Status);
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

        Assert.Equal(CharacterStatus.Ready, character.Status);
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
            CharacterId.New(), CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, null, null, null, Now, null, null);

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

    private static Character Start() =>
        Character.Start(CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", Now);

    private static Character Ready()
    {
        var character = Start();
        character.SaveDraft("review", """{"level":1}""", "Mira", Now);
        character.CompleteWorkflow(Now);
        return character;
    }
}
