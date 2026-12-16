using DmTool.Application.Appearances;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.ChangeWorldAppearance;
using DmTool.Application.Worlds.Commands.CreateWorld;
using DmTool.Application.Worlds.Commands.DeleteWorld;
using DmTool.Application.Worlds.Commands.RestoreWorld;
using DmTool.Application.Worlds.Commands.UpdateWorld;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Worlds;

[MutationType]
internal static partial class WorldMutations
{
    [Error<ValidationError>]
    public static async Task<WorldModel> CreateWorldAsync(
        WorldDraft world, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new CreateWorldCommand(world), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> UpdateWorldAsync(
        [ID("World")] WorldId id,
        string name,
        string? description,
        string? settingNotes,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(
            await mediator.Send(new UpdateWorldCommand(id, name, description, settingNotes), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> ChangeWorldAppearanceAsync(
        [ID("World")] WorldId id, AppearanceData appearance, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new ChangeWorldAppearanceCommand(id, appearance), cancellationToken));

    [Error<ValidationError>]
    [ID("World")]
    public static async Task<WorldId> DeleteWorldAsync(
        [ID("World")] WorldId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteWorldCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<WorldModel> RestoreWorldAsync(
        [ID("World")] WorldId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new RestoreWorldCommand(id), cancellationToken));
}
