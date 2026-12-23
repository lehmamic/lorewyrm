using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ConfirmCharacterRuleSystemUpgrade;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

public sealed class ConfirmCharacterRuleSystemUpgradeTests
{
    private const string Surveyor = "dnd-2024:background:surveyor";

    private readonly MigrationScenario _scenario = new();

    [Fact]
    public async Task TheOwnerMovesACharacterWithoutCampaignToTheNewMajor()
    {
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));
        var character = _scenario.Finished(inCampaign: false);

        var response = await ConfirmAsync(character);

        Assert.Equal("2.0.0", response.StateVersion);
        Assert.Contains(_scenario.Runs, run => run.Trigger == MigrationTrigger.CharacterUpgrade && run.Counts!.Migrated == 1);
    }

    [Fact]
    public async Task ACharacterInACampaignWaitsForItsGameMaster()
    {
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));

        await Assert.ThrowsAsync<ConflictException>(() => ConfirmAsync(_scenario.Finished()));
    }

    [Fact]
    public async Task WithoutANewerMajorThereIsNothingToConfirm() =>
        await Assert.ThrowsAsync<ConflictException>(() => ConfirmAsync(_scenario.Finished(inCampaign: false)));

    [Fact]
    public async Task SomeoneElseCannotConfirm()
    {
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));
        var character = _scenario.Finished(inCampaign: false);
        _scenario.Context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ConfirmAsync(character));
    }

    [Fact]
    public async Task ALockedBookRefusesTheConfirmationAndChangesNothing()
    {
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Entry(Surveyor));
        var character = _scenario.Finished(inCampaign: false);
        await _scenario.OpenAsync(character);
        _scenario.Engine.AsksFor = Surveyor;

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => ConfirmAsync(character));

        Assert.Equal((MigrationScenario.Current, null), (character.StateVersion, character.MigrationHold));
    }

    [Fact]
    public async Task AFailedUpgradeStaysOnTheFormerMajorAndIsNotOfferedAgain()
    {
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));
        var character = _scenario.Finished(inCampaign: false);
        await _scenario.OpenAsync(character);
        _scenario.Engine.FailsOn = PluginOperation.Migrate;

        var response = await ConfirmAsync(character);

        Assert.Equal(("1.1.0", "2.0.0"), (response.StateVersion, response.MigrationHold!.TargetVersion));
        await Assert.ThrowsAsync<ConflictException>(() => ConfirmAsync(character));
    }

    [Fact]
    public async Task AFailedMajorDoesNotBringBackTheVersionThatWasTakenBack()
    {
        var character = _scenario.Finished(inCampaign: false);
        await _scenario.RevertAsync(await _scenario.InstallAsync());
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));
        _scenario.Engine.FailsOn = PluginOperation.Migrate;
        await ConfirmAsync(character);
        _scenario.Engine.FailsOn = null;

        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.Former, "2.0.0"), (character.StateVersion, character.MigrationHold!.Target.Value));

        await _scenario.InstallAsync("1.2.0");
        Assert.Equal(("1.2.0", null), (character.StateVersion.Value, character.MigrationHold));
        await Assert.ThrowsAsync<ConflictException>(() => ConfirmAsync(character));

        _scenario.Context.Has(Plugin("2.0.1", pack: MigrationScenario.Pack));
        Assert.Equal("2.0.1", (await ConfirmAsync(character)).StateVersion);
    }

    [Fact]
    public async Task TakingBackAMajorDoesNotBringBackTheVersionThatWasTakenBackBefore()
    {
        var character = _scenario.Finished(inCampaign: false);
        await _scenario.RevertAsync(await _scenario.InstallAsync());
        _scenario.Context.Has(Plugin("2.0.0", pack: MigrationScenario.Pack));
        await ConfirmAsync(character);
        await _scenario.RevertAsync(_scenario.Runs.Single(run => run.Trigger == MigrationTrigger.CharacterUpgrade));

        await _scenario.OpenAsync(character);

        Assert.Equal((MigrationScenario.Former, "2.0.0"), (character.StateVersion, character.MigrationHold!.Target.Value));
    }

    private async Task<CharacterResponse> ConfirmAsync(Character character) =>
        await new ConfirmCharacterRuleSystemUpgradeCommandHandler(
                _scenario.Context.CharacterLoader(_scenario.Engine),
                _scenario.Context.CharacterRules,
                _scenario.Context.CharacterMigrator(_scenario.Engine),
                _scenario.Context.CharacterAccess,
                _scenario.Context.CharacterResponses,
                _scenario.Context.Policy)
            .Handle(new ConfirmCharacterRuleSystemUpgradeCommand(character.Id), TestContext.Current.CancellationToken);
}
