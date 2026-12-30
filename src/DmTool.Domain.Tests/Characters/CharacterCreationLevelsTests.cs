using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterCreationLevelsTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly Instant Later = Now.Plus(Duration.FromHours(1));

    [Fact]
    public void ACreationStaysADraftWhileItGoesThroughTheLevels()
    {
        var character = Start();
        Assert.Null(character.WorkflowBase);

        character.ContinueCreation("level-up", "training", "second", Later);

        Assert.Equal((CharacterStatus.Draft, null, "first"), (character.Status, character.State, character.WorkflowBase));
        Assert.Equal(
            ("level-up", "training", "second"),
            (character.Draft!.WorkflowId, character.Draft.StepId, character.Draft.State));

        character.CompleteWorkflow(Later);

        Assert.Equal((CharacterStatus.Active, "second", null), (character.Status, character.State, character.Draft));
    }

    [Fact]
    public void AStepBackKeepsTheLevelAboveUntilTheCreationGoesOn()
    {
        var character = Start();
        character.ContinueCreation("level-up", "training", "second", Now);

        character.ReturnToPreviousLevel(Later);

        Assert.Equal(
            new WorkflowDraft(
                "create", "review", "first", Later, new CreationLevels([], [new WaitingLevel("level-up", "second", "first")])),
            character.Draft);

        character.SaveDraft("gear", "first changed", "Mira", Later);
        character.ContinueCreation("level-up", "training", "second changed", Later);

        Assert.Equal(
            new WorkflowDraft(
                "level-up", "training", "second changed", Later,
                new CreationLevels([new PassedLevel("create", "gear", "first changed")], [])),
            character.Draft);
    }

    [Fact]
    public void OnlyALaterLevelOfACreationGoesBack()
    {
        var character = Start();

        Assert.Throws<DomainException>(() => character.ReturnToPreviousLevel(Later));

        character.CompleteWorkflow(Now);
        character.StartWorkflow("level-up", "training", "second", Now);

        Assert.Throws<DomainException>(() => character.ReturnToPreviousLevel(Later));
        Assert.Throws<DomainException>(() => character.ContinueCreation("level-up", "training", "third", Later));
    }

    [Fact]
    public void ACreationGoesOnOnlyWithAName()
    {
        var character = Start();
        character.SaveDraft("review", "first", null, Now);

        Assert.Throws<DomainException>(() => character.ContinueCreation("level-up", "training", "second", Later));
    }

    [Fact]
    public void ReplacedEntriesReachEveryLevel()
    {
        var character = Start();
        character.ContinueCreation("level-up", "training", "second", Now);
        character.ContinueCreation("level-up", "training", "third", Now);
        character.ReturnToPreviousLevel(Now);

        character.MapEntryReferences((_, _, value, _) => $"new {value}");

        Assert.Equal(["new second", "new first", "new third", "new second"], character.Draft!.States);
    }

    private static Character Start()
    {
        var character = Character.Start(
            null, UserId.New(), RuleSystemCatalog.DnD2024, "create", "review", "first", StateVersions.Current, Now);
        character.SaveDraft("review", "first", "Mira", Now);
        return character;
    }
}
