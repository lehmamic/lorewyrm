using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterAdditionTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly CompendiumEntryId Tongue = CompendiumEntryId.From("dnd-2024:tongue:heron");
    private static readonly CompendiumEntryId Charm = CompendiumEntryId.From("dnd-2024:item:charm");

    [Fact]
    public void TheFingerprintWithoutAdditionsStaysAsStoredToday()
    {
        var backup = new CharacterBackup(
            """{"level":1}""",
            new WorkflowDraft("level-up", "points", """{"level":2}""", Instant.FromUtc(2026, 1, 2, 3, 4)),
            """{"notes":"Hurt"}""",
            Calculation: null,
            PluginVersion.From("1.2.3"));

        Assert.Equal("fd1d57e8b6c9f35b6c3601c9b2e1081ee2f44a64fb13dbb4a1a3de4dd6e9de0d", backup.Fingerprint);
    }

    [Fact]
    public void AnAdditionKeepsItsRoleNoteAndOriginAndCanBeRemoved()
    {
        var character = Finished();

        character.AddAddition(Tongue, "speaker", "  Learned in the marsh ", isFromGameMaster: true, Now);
        character.AddAddition(Charm, role: null, "   ", isFromGameMaster: false, Now);

        Assert.Equal(
            [
                (Tongue, "speaker", "Learned in the marsh", true, Now),
                (Charm, null, null, false, Now),
            ],
            character.Additions.Select(addition =>
                (addition.EntryId, addition.Role, addition.Note, addition.IsFromGameMaster, addition.AddedAt)));

        character.RemoveAddition(Tongue, Now);

        Assert.Equal(Charm, Assert.Single(character.Additions).EntryId);
        Assert.Throws<DomainException>(() => character.RemoveAddition(Tongue, Now));
    }

    [Fact]
    public void AnEntryIsThereOnceAndNotesAndAdditionsHaveALimit()
    {
        var character = Finished();
        character.AddAddition(Tongue, null, new string('a', Character.AdditionNoteMaxLength), true, Now);

        Assert.Throws<DomainException>(() => character.AddAddition(Tongue, null, null, true, Now));
        Assert.Throws<DomainException>(() =>
            character.AddAddition(Charm, null, new string('a', Character.AdditionNoteMaxLength + 1), true, Now));
        for (var index = 1; index < Character.MaxAdditions; index++)
        {
            character.AddAddition(CompendiumEntryId.From($"dnd-2024:item:n{index}"), null, null, true, Now);
        }

        Assert.Throws<DomainException>(() => character.AddAddition(Charm, null, null, true, Now));
    }

    [Fact]
    public void AdditionsNeedAFinishedCharacterThatIsNotOnHold()
    {
        var draft = Character.Start(
            null, UserId.New(), RuleSystemCatalog.DnD2024, "create", "class", "{}", StateVersions.Current, Now);
        var held = Finished();
        held.AddAddition(Tongue, null, null, true, Now);
        held.AddAddition(Charm, null, null, true, Now);
        held.RemoveAddition(Charm, Now);
        held.HoldMigration(new MigrationHold(PluginVersion.From("2.0.0"), MigrationHoldReason.Failed, Now));

        Assert.Throws<DomainException>(() => draft.AddAddition(Tongue, null, null, true, Now));
        Assert.Throws<DomainException>(() => held.AddAddition(Charm, null, null, true, Now));
        Assert.Throws<DomainException>(() => held.RemoveAddition(Tongue, Now));
        Assert.Throws<DomainException>(() => held.RestoreAddition(Charm, Now));
    }

    [Fact]
    public void ATransferCopiesTheAdditions()
    {
        var character = Finished();
        character.AddAddition(Tongue, "speaker", "Note", true, Now);
        character.AddAddition(Charm, null, null, true, Now);
        character.RemoveAddition(Charm, Now);

        var copy = character.TransferTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now);

        Assert.Equal(character.Additions, copy.Additions);
        Assert.Empty(copy.RemovedAdditions);
    }

    [Fact]
    public void TakingAMigrationBackLeavesTheAdditionsAndSeesALaterCorrection()
    {
        var character = Finished();
        var backup = CharacterBackup.Of(character);
        var without = backup.Fingerprint;

        character.AddAddition(Tongue, null, "Note", true, Now);

        Assert.NotEqual(without, CharacterBackup.Of(character).Fingerprint);
        character.TakeMigrationBack(backup, new MigrationHold(PluginVersion.From("2.0.0"), MigrationHoldReason.TakenBack, Now));
        Assert.Equal(Tongue, Assert.Single(character.Additions).EntryId);
    }

    [Fact]
    public void AReplacedIdThatTheCharacterAlreadyHasIsHadOnceAndCanBeTakenBack()
    {
        var character = Finished();
        character.AddAddition(Tongue, null, "Former", true, Now);
        character.AddAddition(Charm, null, "Kept", true, Now);

        var backup = ReferenceBackup.Rewrite(
            character, (_, _, value, _) => value.Replace(Tongue.Value, Charm.Value, StringComparison.Ordinal));

        Assert.Equal((Charm, "Former"), Assert.Single(character.Additions.Select(a => (a.EntryId, a.Note))));
        Assert.Equal(
            $"additions.{character.RecordedAdditions[0].Id.Value}.entry", Assert.Single(backup.Values).Path);

        Assert.True(backup.Restore(character));
        Assert.Equal([Tongue, Charm], character.Additions.Select(addition => addition.EntryId));
    }

    [Fact]
    public void AReplacementIsTakenBackAfterAnEarlierAdditionWasRemoved()
    {
        var character = Finished();
        character.AddAddition(Charm, null, null, true, Now);
        character.AddAddition(Tongue, null, null, true, Now);
        var backup = ReferenceBackup.Rewrite(
            character, (_, _, value, _) => value.Replace("heron", "crane", StringComparison.Ordinal));

        character.RemoveAddition(Charm, Now);

        Assert.True(backup.Restore(character));
        Assert.Equal(Tongue, Assert.Single(character.Additions).EntryId);
    }

    [Fact]
    public void ARemovalIsTakenBackAsItWasUntilThePeriodEnds()
    {
        var character = Finished();
        character.AddAddition(Tongue, "speaker", "Note", false, Now);
        character.AddAddition(Charm, null, null, true, Now + Duration.FromHours(1));
        var before = character.Additions;
        var fingerprint = CharacterBackup.Of(character).Fingerprint;
        var removedAt = Now + Duration.FromDays(1);

        character.RemoveAddition(Tongue, removedAt);
        Assert.NotEqual(fingerprint, CharacterBackup.Of(character).Fingerprint);
        character.RestoreAddition(Tongue, removedAt + Character.ReopenPeriod);

        Assert.Equal(before, character.Additions);
        Assert.Equal(fingerprint, CharacterBackup.Of(character).Fingerprint);
        Assert.Empty(character.RemovedAdditions);

        character.RemoveAddition(Tongue, removedAt);
        RefusesToRestore(character, removedAt + Character.ReopenPeriod + Duration.FromSeconds(1));
    }

    [Fact]
    public void ARemovalIsNotTakenBackInAnotherCampaignOrOutsideOfOne()
    {
        var character = Finished();
        character.AddAddition(Tongue, null, null, true, Now);
        character.RemoveAddition(Tongue, Now);

        character.LeaveCampaign(Now);
        RefusesToRestore(character, Now);

        character.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now);
        RefusesToRestore(character, Now);
    }

    [Fact]
    public void AnEntryThatWasGivenAgainOrNeverRemovedIsNotRestored()
    {
        var character = Finished();
        RefusesToRestore(character, Now);
        character.AddAddition(Tongue, null, "Former", true, Now);
        character.RemoveAddition(Tongue, Now);
        character.AddAddition(Tongue, null, "Again", true, Now);

        Assert.Throws<DomainException>(() => character.RestoreAddition(Tongue, Now));

        Assert.Equal("Again", Assert.Single(character.Additions).Note);
    }

    [Fact]
    public void OnlyTheLastRemovalIsTakenBack()
    {
        var character = Finished();
        var later = Now + Duration.FromMinutes(1);
        character.AddAddition(Tongue, null, "Former", true, Now);
        character.RemoveAddition(Tongue, Now);
        character.AddAddition(Tongue, null, "Again", true, later);
        character.RemoveAddition(Tongue, later);

        character.RestoreAddition(Tongue, later);

        Assert.Equal("Again", Assert.Single(character.RecordedAdditions).Note);
    }

    [Fact]
    public void WhatCanBeRestoredIsTheLastRemovalWhileItCanStillBeTakenBack()
    {
        var character = Finished();
        character.AddAddition(Tongue, null, "Former", true, Now);
        character.RemoveAddition(Tongue, Now);
        character.AddAddition(Tongue, null, "Again", false, Now);
        character.RemoveAddition(Tongue, Now + Duration.FromMinutes(1));

        var restorable = character.FindRestorableAdditions(Tongue, Now + Duration.FromMinutes(1));

        Assert.Equal("Again", Assert.Single(restorable).Addition.Note);
        Assert.Empty(character.FindRestorableAdditions(Tongue, Now + Duration.FromDays(1)));
    }

    [Fact]
    public void ARestoreKeepsTheLimitAndARemovalForgetsOldOnes()
    {
        var character = Finished();
        character.AddAddition(Tongue, null, null, true, Now);
        character.RemoveAddition(Tongue, Now);
        for (var index = 0; index < Character.MaxAdditions; index++)
        {
            character.AddAddition(CompendiumEntryId.From($"dnd-2024:item:n{index}"), null, null, true, Now);
        }

        Assert.Throws<DomainException>(() => character.RestoreAddition(Tongue, Now));

        character.RemoveAddition(
            CompendiumEntryId.From("dnd-2024:item:n0"), Now + Character.ReopenPeriod + Duration.FromSeconds(1));
        Assert.Equal("dnd-2024:item:n0", Assert.Single(character.RemovedAdditions).Addition.EntryId.Value);
    }

    [Fact]
    public void ARemovedEntryWhoseIdWasReplacedIsRestoredWithTheNewId()
    {
        var character = Finished();
        character.AddAddition(Tongue, null, null, true, Now);
        character.RemoveAddition(Tongue, Now);

        ReferenceBackup.Rewrite(
            character, (_, _, value, _) => value.Replace(Tongue.Value, Charm.Value, StringComparison.Ordinal));
        character.RestoreAddition(Charm, Now);

        Assert.Equal(Charm, Assert.Single(character.Additions).EntryId);
    }

    private static void RefusesToRestore(Character character, Instant now)
    {
        var refusal = Assert.Throws<DomainException>(() => character.RestoreAddition(Tongue, now));

        Assert.Equal("This addition can no longer be restored.", refusal.Message);
        Assert.DoesNotContain(character.Additions, addition => addition.EntryId == Tongue);
    }

    private static Character Finished()
    {
        var character = Character.Start(
            CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "create", "class", "{}", StateVersions.Current, Now);
        character.SaveDraft("class", "{}", "Mira", Now);
        character.CompleteWorkflow(Now);
        return character;
    }
}
