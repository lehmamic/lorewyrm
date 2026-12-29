using DmTool.Application.Cleanup;
using DmTool.Application.Cleanup.Commands.DeleteOrphanedImages;
using DmTool.Application.Cleanup.Commands.DeleteRemovedContent;
using DmTool.Application.Cleanup.Commands.DeleteRulePluginVersions;
using DmTool.Application.Cleanup.Commands.UndoCleanup;
using DmTool.Application.Compendium.Commands.ReplaceRemovedEntry;
using DmTool.Server.GraphQL.Errors;
using DmTool.Server.GraphQL.Migrations;
using Mediator;

namespace DmTool.Server.GraphQL.Cleanup;

[MutationType]
internal static partial class CleanupMutations
{
    [Error<ValidationError>]
    [GraphQLDescription(
        "Deletes removed entries, removed layers and retired packs that nothing uses. What is in use is kept. Only for administrators.")]
    public static async Task<CleanupResultModel> DeleteRemovedContentAsync(
        IReadOnlyList<RemovedContentInput> items, [Service] IMediator mediator, [Service] IHostApplicationLifetime lifetime) =>
        CleanupResultModel.From(await mediator.Send(
            new DeleteRemovedContentCommand([.. items.Select(item => new ContentToDelete(item.EntryId, item.PackId))]),
            lifetime.ApplicationStopping));

    [GraphQLDescription(
        "Deletes versions of rule plugins that nothing uses. Their numbers and checksums stay. Only for administrators.")]
    public static async Task<CleanupResultModel> DeleteRulePluginVersionsAsync(
        IReadOnlyList<string> ids, [Service] IMediator mediator, [Service] IHostApplicationLifetime lifetime) =>
        CleanupResultModel.From(await mediator.Send(new DeleteRulePluginVersionsCommand(ids), lifetime.ApplicationStopping));

    [GraphQLDescription("Deletes all images that nothing uses. Only for administrators.")]
    public static async Task<CleanupResultModel> DeleteOrphanedImagesAsync(
        [Service] IMediator mediator, [Service] IHostApplicationLifetime lifetime) =>
        CleanupResultModel.From(await mediator.Send(new DeleteOrphanedImagesCommand(), lifetime.ApplicationStopping));

    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "cleanupId")]
    [GraphQLDescription("Brings back what a cleanup deleted, for 30 minutes. Only for administrators.")]
    public static async Task<Guid> UndoCleanupAsync(
        Guid id, [Service] IMediator mediator, [Service] IHostApplicationLifetime lifetime) =>
        await mediator.Send(new UndoCleanupCommand(id), lifetime.ApplicationStopping);

    [Error<ValidationError>]
    [GraphQLDescription(
        "Rewrites every reference to a removed entry to another one in the background. Only for administrators.")]
    public static async Task<MigrationRunModel> ReplaceRemovedEntryAsync(
        string entryId,
        string replacementId,
        [Service] IMediator mediator,
        [Service] IHostApplicationLifetime lifetime,
        string locale = "en") =>
        MigrationRunModel.From(await mediator.Send(
            new ReplaceRemovedEntryCommand(entryId, replacementId, locale), lifetime.ApplicationStopping));
}
