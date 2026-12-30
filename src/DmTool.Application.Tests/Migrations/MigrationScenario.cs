using DmTool.Application.Characters;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Migrations;
using DmTool.Application.Migrations.Commands.ExecuteMigrationRun;
using DmTool.Application.Migrations.Commands.RevertMigrationRun;
using DmTool.Application.RulePlugins.Commands.ConfirmRuleSystemUpgrade;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

internal sealed class MigrationScenario
{
    public const string State = """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[]}""";
    public const string Play = """{"used":{"hitPoints":4}}""";

    public const string Pack =
        """
        {
          "entries": [],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] },
            { "id": "change", "kind": "custom", "label": { "en": "Change" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] }
          ],
          "sheet": { "statblock": [] }
        }
        """;

    public static readonly PluginVersion Former = PluginVersion.From("1.0.0");
    public static readonly PluginVersion Current = PluginVersion.From("1.1.0");

    public MigrationScenario()
    {
        Context.SignedIn = User;
        Campaign = Context.Has(CampaignFactory.With(
            CampaignFactory.Start(Context.Has(WorldFactory.Own(User)), User), CampaignMembers.StartedBy(User)));
        Context.Has(Plugin("1.0.0", pack: Pack));
        Context.Has(Plugin("1.1.0", pack: Pack));
    }

    public HandlerContext Context { get; } = new();

    public MigratingRuleEngine Engine { get; } = new();

    public UserId User { get; } = UserId.New();

    public Campaign Campaign { get; }

    public IReadOnlyList<MigrationRun> Runs => Context.MigrationRunRepository.Runs;

    public IReadOnlyCollection<MigrationItem> Items => Context.MigrationRunRepository.Items;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public MigrationRunResponses Responses =>
        new(Context.MigrationRunRepository, Context.Campaigns, Context.RuleSystems, Context.Clock);

    public Character Finished(string name = "Mira", bool inCampaign = true, PluginVersion? version = null, string state = State)
    {
        var character = Character.StartForCampaign(
            Campaign.Id, User, RuleSystemCatalog.DnD2024, "create", "class", state, version ?? Former, WorldFactory.CreatedAt);
        character.SaveDraft("class", state, name, WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.ChangePlay(Play, WorldFactory.CreatedAt);
        if (!inCampaign)
        {
            character.LeaveCampaign(WorldFactory.CreatedAt);
        }

        Context.Characters.AddAsync(character, Token);
        return character;
    }

    public Character Creating(Func<int, string> stateOf)
    {
        var character = Character.Start(
            null, User, RuleSystemCatalog.DnD2024, "create", "class", stateOf(1), Former, WorldFactory.CreatedAt);
        character.SaveDraft("class", stateOf(1), "Mira", WorldFactory.CreatedAt);
        Context.Characters.AddAsync(character, Token);
        return character;
    }

    public Statblock Statblock(string name = "Guard", string data = """{"ac":14}""", PluginVersion? version = null)
    {
        var statblock = Domain.Statblocks.Statblock.Create(
            Campaign.Id, name, data, null, version ?? Former, WorldFactory.CreatedAt);
        Context.Statblocks.AddAsync(statblock, Token);
        return statblock;
    }

    public async Task<CharacterResponse> OpenAsync(Character character) =>
        await new GetCharacterQueryHandler(Context.CharacterLoader(Engine), Context.CharacterResponses, Context.Policy)
            .Handle(new GetCharacterQuery(character.Id), Token);

    public async Task<MigrationRun> InstallAsync(string version = "1.1.0")
    {
        var plugin = await Context.RulePlugins.FindByIdAsync(
                RulePluginId.For(RuleSystemCatalog.DnD2024, PluginVersion.From(version)), Token)
            ?? Context.Has(Plugin(version, pack: Pack));
        await Context.MigrationRuns.EnsureForInstallAsync(plugin, Token);
        await WorkAsync();
        return Runs.Single(run => run.Key == MigrationRun.InstallKey(RuleSystemCatalog.DnD2024, plugin.Manifest.Version));
    }

    public async Task ConfirmCampaignAsync() =>
        await new ConfirmRuleSystemUpgradeCommandHandler(
                Context.Campaigns,
                Context.RulePluginSelection,
                Context.MigrationRuns,
                Context.Policy,
                Context.CampaignResponses,
                Context.Clock)
            .Handle(new ConfirmRuleSystemUpgradeCommand(Campaign.Id), Token);

    public async Task WorkAsync()
    {
        while (await Context.MigrationRunRepository.ClaimDueAsync(MigrationRuns.Lease, Token) is { } run)
        {
            await ExecuteAsync(run);
        }
    }

    public async Task ExecuteAsync(MigrationRun run) =>
        await new ExecuteMigrationRunCommandHandler(Context.MigrationRunRepository, Executor, ReplacementExecutor, Reverter)
            .Handle(new ExecuteMigrationRunCommand(run.Id), Token);

    public async Task<MigrationRunResponse> RevertAsync(MigrationRun run)
    {
        SignInAsAdministrator();
        var response = await new RevertMigrationRunCommandHandler(
                Context.MigrationRunRepository, Responses, Context.CurrentUser, Context.Policy, Context.Clock)
            .Handle(new RevertMigrationRunCommand(run.Id), Token);
        await WorkAsync();
        return response;
    }

    public void SignInAsAdministrator() => Context.CurrentUser.IsAdministrator.Returns(true);

    public void CheckBooksAsInProduction() => Context.EngineSourceAccess = Context.RealSourceAccess;

    public void SignOut()
    {
        CheckBooksAsInProduction();
        Context.CurrentUser.IsAuthenticated.Returns(false);
        Context.CurrentUser.Id.Returns(_ => throw new InvalidOperationException("Nobody is signed in."));
    }

    public static Statblock MigratedCopy(Statblock source) =>
        new(
            source.Id,
            source.CampaignId,
            source.Name,
            source.Data,
            Current,
            source.Notes,
            source.Base,
            source.CopiedFromEntryId,
            source.SourceKey,
            source.CreatedAt,
            updatedAt: null,
            deletedAt: null);

    public static Character Copy(Character character) =>
        new(
            character.Id,
            character.OwnerId,
            character.RuleSystemId,
            character.Name,
            character.Status,
            character.State,
            character.Draft,
            character.StateVersion,
            character.Assignments,
            character.Origin,
            character.CreatedForCampaignId,
            character.CreatedAt,
            updatedAt: null,
            deletedAt: null,
            play: character.Play);

    private MigrationRunExecutor Executor =>
        new(
            Context.Campaigns,
            Context.Characters,
            Context.Statblocks,
            Context.RulePluginSelection,
            Context.CharacterRules,
            Context.CharacterMigrator(Engine),
            Context.StatblockMigrator(Engine),
            Context.MigrationRuns,
            Context.EntryReplacementCatalog,
            NullLogger<MigrationRunExecutor>.Instance);

    private ReplacementRunExecutor ReplacementExecutor =>
        new(
            Context.ReferencingDocuments,
            Context.Campaigns,
            Context.CharacterRules,
            Context.RulePluginSelection,
            Context.EntryReplacementCatalog,
            Context.MigrationRuns,
            NullLogger<ReplacementRunExecutor>.Instance);

    private MigrationRunReverter Reverter =>
        new(
            Context.Characters,
            Context.Statblocks,
            Context.MigrationRunRepository,
            Context.MigrationRuns,
            Context.ReferencingDocuments,
            Context.Compendium,
            Context.EntryReplacements,
            Context.EntryReplacementCatalog,
            Context.WriteLock,
            Context.Clock);
}
