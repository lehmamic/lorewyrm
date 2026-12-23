using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterMigrationTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 18, 0);
    private static readonly PluginVersion Former = PluginVersion.From("1.0.0");
    private static readonly PluginVersion Current = PluginVersion.From("1.1.0");
    private static readonly PluginVersion Next = PluginVersion.From("1.1.1");
    private static readonly PluginVersion NextMajor = PluginVersion.From("2.0.0");

    [Fact]
    public void ChangesOfTheUserKeepTheStateVersion()
    {
        var character = Finished();

        character.StartWorkflow("level-up", "points", "{}", Now);
        character.SaveDraft("points", "{}", "Mira", Now);
        character.CompleteWorkflow(Now);
        character.ChangePlay("{}", Now);

        Assert.Equal(Former, character.StateVersion);
    }

    [Fact]
    public void AMigrationReplacesTheValuesAndResolvesTheHold()
    {
        var character = Finished();
        character.HoldMigration(Hold(MigrationHoldReason.WaitingForBook));

        character.Migrate(CharacterBackup.Of(character) with { State = """{"new":1}""", StateVersion = Current });

        Assert.Equal(("""{"new":1}""", Current, null), (character.State, character.StateVersion, character.MigrationHold));
        Assert.False(character.NeedsMigrationTo(Current));
    }

    [Theory]
    [InlineData(MigrationHoldReason.Failed, false)]
    [InlineData(MigrationHoldReason.TakenBack, false)]
    [InlineData(MigrationHoldReason.WaitingForBook, true)]
    public void OnlyAWaitingCharacterTriesTheSameVersionAgain(MigrationHoldReason reason, bool triesAgain)
    {
        var character = Finished();
        character.HoldMigration(Hold(reason));

        Assert.Equal((triesAgain, true), (character.NeedsMigrationTo(Current), character.NeedsMigrationTo(Next)));
    }

    [Fact]
    public void OnHoldTheChoicesAreLockedButNotThePlayValues()
    {
        var character = Finished();
        character.StartWorkflow("level-up", "points", "{}", Now);
        character.HoldMigration(Hold(MigrationHoldReason.Failed));

        Assert.Throws<DomainException>(() => character.SaveDraft("points", "{}", "Mira", Now));
        Assert.Throws<DomainException>(() => character.CompleteWorkflow(Now));
        character.DiscardWorkflow(Now);
        Assert.Throws<DomainException>(() => character.StartWorkflow("level-up", "points", "{}", Now));
        character.ChangePlay("""{"notes":"Hurt"}""", Now);

        Assert.Equal("""{"notes":"Hurt"}""", character.Play);
    }

    [Fact]
    public void TakingBackRestoresTheBackup()
    {
        var character = Finished();
        var backup = CharacterBackup.Of(character);
        character.Migrate(backup with { State = """{"new":1}""", StateVersion = Current });

        character.TakeMigrationBack(backup, Hold(MigrationHoldReason.TakenBack));

        Assert.Equal(backup, CharacterBackup.Of(character));
        Assert.Equal(MigrationHoldReason.TakenBack, character.MigrationHold!.Reason);
    }

    [Fact]
    public void ARefusedVersionStaysRefusedWhenALowerOneIsTakenBack()
    {
        var character = Finished();
        var backup = CharacterBackup.Of(character);
        character.HoldMigration(Hold(MigrationHoldReason.Failed, Next));

        character.TakeMigrationBack(backup, Hold(MigrationHoldReason.TakenBack));

        Assert.Equal((Next, MigrationHoldReason.TakenBack), (character.MigrationHold!.Target, character.MigrationHold.Reason));
        Assert.Equal((false, false, true),
            (character.NeedsMigrationTo(Current), character.NeedsMigrationTo(Next), character.NeedsMigrationTo(PluginVersion.From("1.2.0"))));
    }

    [Fact]
    public void EachMajorLineRemembersWhatItRefused()
    {
        var character = Finished();
        character.HoldMigration(Hold(MigrationHoldReason.TakenBack));
        character.HoldMigration(Hold(MigrationHoldReason.Failed, NextMajor));

        Assert.False(character.NeedsMigrationTo(Current));

        character.Migrate(CharacterBackup.Of(character) with { StateVersion = Next });

        Assert.Null(character.MigrationHold);
        Assert.Equal((false, true),
            (character.NeedsMigrationTo(NextMajor), character.NeedsMigrationTo(PluginVersion.From("2.0.1"))));
    }

    [Theory]
    [InlineData(MigrationHoldReason.Failed)]
    [InlineData(MigrationHoldReason.WaitingForBook)]
    public void AHoldForTheMajorOfTheFormerCampaignEndsWithTheCampaign(MigrationHoldReason reason)
    {
        var former = Finished();
        former.HoldMigration(Hold(reason, NextMajor));
        var copy = former.TransferTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now);
        former.LeaveCampaign(Now);

        Assert.All([former, copy], character =>
        {
            Assert.Null(character.MigrationHold);
            Assert.Equal(reason == MigrationHoldReason.WaitingForBook, character.NeedsMigrationTo(NextMajor));
            character.StartWorkflow("level-up", "points", "{}", Now);
        });
    }

    [Fact]
    public void ACampaignOfAnOlderMajorDoesNotTakeTheCharacter()
    {
        var character = Finished(PluginVersion.From("2.0.0"));

        Assert.Throws<DomainException>(() => character.TransferTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now));
        character.LeaveCampaign(Now);
        Assert.Throws<DomainException>(() => character.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 1, Now));
        character.AssignTo(CampaignId.New(), RuleSystemCatalog.DnD2024, 2, Now);

        Assert.NotNull(character.CampaignId);
    }

    [Fact]
    public void TheFingerprintSeesEveryChangeOfTheValuesButNotTheCalculation()
    {
        var character = Finished();
        var before = CharacterBackup.Of(character).Fingerprint;

        character.RecordCalculation(new CharacterCalculation("1.0.0", Now, "{}", new Dictionary<string, string>()));
        Assert.Equal(before, CharacterBackup.Of(character).Fingerprint);

        character.ChangePlay("""{"notes":"Hurt"}""", Now);
        Assert.NotEqual(before, CharacterBackup.Of(character).Fingerprint);
    }

    private static MigrationHold Hold(MigrationHoldReason reason, PluginVersion? target = null) =>
        new(target ?? Current, reason, Now);

    private static Character Finished(PluginVersion? version = null)
    {
        var character = Character.StartForCampaign(
            CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", version ?? Former, Now);
        character.SaveDraft("class", "{}", "Mira", Now);
        character.CompleteWorkflow(Now);
        return character;
    }
}
