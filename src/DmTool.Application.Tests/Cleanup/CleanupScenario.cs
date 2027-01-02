using DmTool.Application.Abstractions.Images;
using DmTool.Application.Cleanup;
using DmTool.Application.Cleanup.Commands.DeleteOrphanedImages;
using DmTool.Application.Cleanup.Commands.DeleteRemovedContent;
using DmTool.Application.Cleanup.Commands.DeleteRulePluginVersions;
using DmTool.Application.Cleanup.Commands.UndoCleanup;
using DmTool.Application.Cleanup.Queries.GetOrphanedImages;
using DmTool.Application.Cleanup.Queries.ListRulePluginVersions;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ReplaceRemovedEntry;
using DmTool.Application.Compendium.Queries.GetCompendiumReferences;
using DmTool.Application.Compendium.Queries.ListRemovedCompendium;
using DmTool.Application.Migrations;
using DmTool.Application.Tests.Migrations;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using Microsoft.Extensions.Logging;
using NSubstitute;

namespace DmTool.Application.Tests.Cleanup;

internal sealed class CleanupScenario
{
    public CleanupScenario()
    {
        Migrations.SignInAsAdministrator();
        UsedImages.ListAsync(CancellationToken.None).ReturnsForAnyArgs(Used);
    }

    public MigrationScenario Migrations { get; } = new();

    public HandlerContext Context => Migrations.Context;

    public InMemoryImageStore Images { get; } = new();

    public HashSet<ImageId> Used { get; } = [];

    public RecordingLogger<RemovedContentCleanup> ContentLog { get; } = new();

    public RecordingLogger<DeleteRulePluginVersionsCommandHandler> PluginLog { get; } = new();

    public RecordingLogger<DeleteOrphanedImagesCommandHandler> ImageLog { get; } = new();

    public RecordingLogger<UndoCleanupCommandHandler> UndoLog { get; } = new();

    public RecordingLogger<ReplaceRemovedEntryCommandHandler> ReplaceLog { get; } = new();

    private IUsedImages UsedImages { get; } = Substitute.For<IUsedImages>();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public async Task<RemovedCompendiumResponse> ListAsync() =>
        await new ListRemovedCompendiumQueryHandler(Context.CompendiumUsage, Context.Policy)
            .Handle(new ListRemovedCompendiumQuery("en"), Token);

    public async Task<CompendiumReferencesResponse?> ReferencesAsync(string? entryId = null, string? packId = null) =>
        await new GetCompendiumReferencesQueryHandler(
                Context.CompendiumUsage,
                new ReferencingObjectDescriber(
                    Context.Campaigns, Context.Worlds, Context.Sessions, Context.CharacterAccess, Context.CurrentUser, Context.Readers),
                Context.Policy)
            .Handle(new GetCompendiumReferencesQuery(entryId, packId, "en"), Token);

    public Task<CleanupResponse> DeleteAsync(params ContentToDelete[] items) => DeleteAsync(Context, ContentLog, items);

    public static async Task<CleanupResponse> DeleteAsync(
        HandlerContext context, ILogger<RemovedContentCleanup> log, params ContentToDelete[] items) =>
        await new DeleteRemovedContentCommandHandler(
                context.CompendiumUsage,
                new RemovedContentCleanup(
                    context.Compendium, context.BookContent, context.ContentPacks, context.EntryReplacements,
                    context.MigrationRunRepository, context.CleanupJournal, context.EntryReplacementCatalog, log),
                context.WriteLock, context.CurrentUser, context.Policy, context.Clock)
            .Handle(new DeleteRemovedContentCommand(items), Token);

    public Task<CleanupResponse> DeleteEntryAsync(string id) => DeleteAsync(new ContentToDelete(id, null));

    public async Task<CleanupResponse> DeletePluginsAsync(params string[] ids) =>
        await new DeleteRulePluginVersionsCommandHandler(
                Context.RulePlugins, PluginUsage, Context.CleanupJournal, Context.EntryReplacementCatalog,
                Context.FacetRefresh, Context.WriteLock, Context.CurrentUser, Context.Policy, Context.Clock, PluginLog)
            .Handle(new DeleteRulePluginVersionsCommand(ids), Token);

    public async Task<IReadOnlyList<RulePluginVersionResponse>> ListPluginsAsync() =>
        await new ListRulePluginVersionsQueryHandler(
                Context.RulePlugins, PluginUsage, Context.SupersededRulePlugins, Context.Updates, Context.Policy)
            .Handle(new ListRulePluginVersionsQuery("en"), Token);

    public async Task<CleanupResponse> DeleteImagesAsync() =>
        await new DeleteOrphanedImagesCommandHandler(
                Orphaned, Images, Context.CleanupJournal, Context.WriteLock, Context.CurrentUser, Context.Policy,
                Context.Clock, ImageLog)
            .Handle(new DeleteOrphanedImagesCommand(), Token);

    public async Task<OrphanedImagesResponse> CountImagesAsync() =>
        await new GetOrphanedImagesQueryHandler(Orphaned, Context.Policy).Handle(new GetOrphanedImagesQuery(), Token);

    public async Task<Guid> UndoAsync(Guid? cleanupId) =>
        await new UndoCleanupCommandHandler(
                Context.CleanupJournal,
                new CleanupRestorer(
                    Context.Compendium, Context.BookContent, Context.ContentPacks, Context.RulePlugins, Images,
                    Context.EntryReplacementCatalog, Context.FacetRefresh),
                Context.WriteLock, Context.CurrentUser, Context.Policy, Context.Clock, UndoLog)
            .Handle(new UndoCleanupCommand(cleanupId ?? Guid.Empty), Token);

    public async Task<MigrationRunResponse> ReplaceAsync(string id, string replacement)
    {
        var catalog = Context.EntryReplacementCatalog;
        return await new ReplaceRemovedEntryCommandHandler(
                new CompendiumEntryLookup(Context.Compendium, catalog), Context.EntryReplacements, catalog,
                Context.MigrationRuns, Migrations.Responses, Context.WriteLock, Context.SourceAccess,
                Context.CurrentUser, Context.Policy, ReplaceLog)
            .Handle(new ReplaceRemovedEntryCommand(id, replacement, "en"), Token);
    }

    public CompendiumEntry? Entry(string id) => Context.Compendium.All.SingleOrDefault(entry => entry.Id.Value == id);

    private RulePluginUsage PluginUsage =>
        new(Context.Campaigns, Context.Characters, Context.ContentPacks, Context.Updates);

    private OrphanedImages Orphaned => new(Images, UsedImages, Context.Clock);
}
