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

    private static MigrationHold Hold(MigrationHoldReason reason) => new(Current, reason, Now);

    private static Character Finished(PluginVersion? version = null)
    {
        var character = Character.StartForCampaign(
            CampaignId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "creation", "class", "{}", version ?? Former, Now);
        character.SaveDraft("class", "{}", "Mira", Now);
        character.CompleteWorkflow(Now);
        return character;
    }
}
