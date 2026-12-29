using DmTool.Application.Authorization;
using DmTool.Application.Cleanup;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Application.Packages;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;
using Microsoft.Extensions.Logging;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Cleanup;

public sealed class DeleteRulePluginVersionsTests
{
    private const string One = "dnd-2024@1.1.0";
    private const string Two = "dnd-2024@2.0.0";

    private readonly CleanupScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private HandlerContext Context => _scenario.Context;

    [Fact]
    public async Task AMajorWithACampaignIsKeptEvenWhenTheCampaignIsDeleted()
    {
        Context.Has(Plugin("2.0.0"));
        _scenario.Migrations.Campaign.Delete(WorldFactory.CreatedAt);

        var listed = await _scenario.ListPluginsAsync();
        var cleanup = await _scenario.DeletePluginsAsync(One, "dnd-2024@1.0.0", "dnd-2024@9.0.0");

        Assert.Equal(["2.0.0", "1.1.0", "1.0.0"], listed.Select(version => version.Version));
        Assert.Equal([0, 1, 1], listed.Select(version => version.Campaigns));
        Assert.Equal(
            [PluginVersionUse.None, PluginVersionUse.Campaigns, PluginVersionUse.Campaigns], listed.Select(version => version.Use));
        Assert.Equal(new CleanupResponse(null, 0, 2), cleanup);
    }

    [Fact]
    public async Task ABareStateVersionOfACharacterDoesNotKeepAMajorWithoutCampaigns()
    {
        var character = _scenario.Migrations.Finished();
        MoveCampaignToMajorTwo();

        var cleanup = await _scenario.DeletePluginsAsync(One, "dnd-2024@1.0.0");

        Assert.Equal((2, 0), (cleanup.Deleted, cleanup.Kept));
        Assert.Equal(1, character.StateVersion.MajorLine);
        Assert.Equal([Two], (await Context.RulePlugins.ListAsync(Token)).Select(plugin => plugin.Id.Value));
        Assert.Contains(
            (LogLevel.Information,
                $"The rule plugin {One} was deleted by {Context.SignedIn.Value} in the cleanup {cleanup.CleanupId}."),
            _scenario.PluginLog.Entries);
    }

    [Fact]
    public async Task ACharacterWithoutACampaignPlaysByTheHighestMajorAfterwards()
    {
        var character = _scenario.Migrations.Finished(inCampaign: false);
        MoveCampaignToMajorTwo();
        Assert.Equal(1, (await Context.CharacterRules.ResolveAsync(character, campaign: null, Token)).Major);
        Assert.NotNull(await Context.CharacterRules.FindUpgradeAsync(character, Token));

        await _scenario.DeletePluginsAsync(One, "dnd-2024@1.0.0");

        var rules = await Context.CharacterRules.ResolveAsync(character, campaign: null, Token);
        Assert.Equal((2, Two), (rules.Major, rules.Plugin!.Id.Value));
        Assert.Null(await Context.CharacterRules.FindUpgradeAsync(character, Token));
    }

    [Fact]
    public async Task AMajorIsKeptWhileACharacterThatRefusedTheUpgradePlaysByIt()
    {
        var character = _scenario.Migrations.Finished(inCampaign: false);
        MoveCampaignToMajorTwo();
        character.TakeMigrationBack(
            CharacterBackup.Of(character),
            new MigrationHold(PluginVersion.From("2.0.0"), MigrationHoldReason.TakenBack, WorldFactory.CreatedAt));

        var cleanup = await _scenario.DeletePluginsAsync(One, "dnd-2024@1.0.0");

        Assert.Equal((1, 1), (cleanup.Deleted, cleanup.Kept));
        Assert.Equal(PluginVersionUse.Characters, (await _scenario.ListPluginsAsync()).Single(version => version.Id == One).Use);
        Assert.Equal(1, (await Context.CharacterRules.ResolveAsync(character, campaign: null, Token)).Major);
    }

    [Fact]
    public async Task TheHighestMajorIsKeptWhileACharacterWithoutACampaignPlaysByIt()
    {
        Context.Has(Plugin("2.0.0"));
        _scenario.Migrations.Finished(inCampaign: false, version: PluginVersion.From("2.0.0"));

        Assert.Equal(PluginVersionUse.Characters, (await _scenario.ListPluginsAsync())[0].Use);
        Assert.Equal(1, (await _scenario.DeletePluginsAsync(Two)).Kept);
    }

    [Fact]
    public async Task ACharacterMovedToAHigherMajorByADeletionKeepsThatMajor()
    {
        Context.Has(PluginOf("chess", "1.0.0"));
        Context.Has(PluginOf("chess", "2.0.0"));
        await Context.Characters.AddAsync(ChessPlayer(), Token);

        var cleanup = await _scenario.DeletePluginsAsync("chess@2.0.0", "chess@1.0.0");

        Assert.Equal((1, 1), (cleanup.Deleted, cleanup.Kept));
        Assert.NotNull(await Context.RulePlugins.FindByIdAsync(RulePluginId.From("chess@2.0.0"), Token));
    }

    [Fact]
    public async Task TheOnlyPluginOfASystemWithAContentPackIsKept()
    {
        Context.Has(PluginOf("chess"));
        var pack = ContentPackFactory.Pack("1.0.0", "chess-pack");
        await Context.ContentPacks.SaveAsync(
            new(
                pack.Id, Domain.RuleSystems.RuleSystemId.From("chess"), pack.Version, "en", ["en"], pack.Sources, "hash", 0,
                WorldFactory.CreatedAt),
            Token);

        Assert.Equal(PluginVersionUse.Compendium, (await _scenario.ListPluginsAsync()).Single(version => version.Id == "chess@1.0.0").Use);
        Assert.Equal(1, (await _scenario.DeletePluginsAsync("chess@1.0.0")).Kept);

        await Context.ContentPacks.DeleteAsync(pack.Id, Token);
        Assert.Equal(1, (await _scenario.DeletePluginsAsync("chess@1.0.0")).Deleted);
    }

    [Fact]
    public async Task NumberAndChecksumStayAndTheNumberIsNeverTakenAgain()
    {
        var plugin = Context.Has(Plugin("2.0.0"));
        await _scenario.DeletePluginsAsync(Two);

        var removed = Assert.Single(Context.RulePlugins.Removed);
        Assert.Equal((plugin.Id, plugin.ContentHash, null), (removed.Id, removed.ContentHash, removed.ReplacedBy));
        var conflict = await Assert.ThrowsAsync<PackageConflictException>(() => InstallAsync(Install("2.0.0", Script + " ")));
        Assert.Contains("deleted", conflict.Message, StringComparison.Ordinal);
        Assert.False((await InstallAsync(Install("2.0.0"))).Installed);
        Assert.Null(await Context.RulePlugins.FindByIdAsync(plugin.Id, Token));
    }

    [Fact]
    public async Task UndoInstallsTheVersionAgain()
    {
        var plugin = Context.Has(Plugin("2.0.0"));
        var cleanup = await _scenario.DeletePluginsAsync(Two);

        await _scenario.UndoAsync(cleanup.CleanupId);

        Assert.Same(plugin, await Context.RulePlugins.FindByIdAsync(plugin.Id, Token));
        Assert.Empty(Context.RulePlugins.Removed);
    }

    [Fact]
    public async Task OnlyAdministratorsSeeAndDeleteVersions()
    {
        Context.Has(Plugin("2.0.0"));
        Context.CurrentUser.IsAdministrator.Returns(false);

        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.ListPluginsAsync());
        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.DeletePluginsAsync(Two));
    }

    private Task<InstallRulePluginResponse> InstallAsync(InstallRulePluginCommand command) =>
        Context.RulePluginInstaller.InstallAsync(command, Token);

    private void MoveCampaignToMajorTwo()
    {
        Context.Has(Plugin("2.0.0"));
        _scenario.Migrations.Campaign.ConfirmRuleSystemUpgrade(2, WorldFactory.CreatedAt);
    }

    private static Character ChessPlayer() =>
        new(
            CharacterId.New(), Domain.Users.UserId.New(), Domain.RuleSystems.RuleSystemId.From("chess"), "Bo", CharacterStatus.Active,
            "{}", draft: null, PluginVersion.From("1.0.0"), [], origin: null, createdForCampaignId: null, WorldFactory.CreatedAt,
            updatedAt: null, deletedAt: null);
}
