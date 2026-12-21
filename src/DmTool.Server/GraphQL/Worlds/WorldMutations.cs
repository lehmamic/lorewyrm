using DmTool.Application.Appearances;
using DmTool.Application.Invitations;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.ChangeWorldAppearance;
using DmTool.Application.Worlds.Commands.ChangeWorldMemberRole;
using DmTool.Application.Worlds.Commands.CreateWorld;
using DmTool.Application.Worlds.Commands.DeleteWorld;
using DmTool.Application.Worlds.Commands.InviteToWorld;
using DmTool.Application.Worlds.Commands.RemoveWorldContributor;
using DmTool.Application.Worlds.Commands.RestoreWorld;
using DmTool.Application.Worlds.Commands.RestoreWorldContributor;
using DmTool.Application.Worlds.Commands.RestoreWorldInvitation;
using DmTool.Application.Worlds.Commands.TransferWorldOwnership;
using DmTool.Application.Worlds.Commands.UpdateWorld;
using DmTool.Application.Worlds.Commands.WithdrawWorldInvitation;
using DmTool.Domain.Authorization;
using DmTool.Domain.Invitations;
using DmTool.Domain.Users;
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

    [Error<ValidationError>]
    public static async Task<WorldModel> InviteToWorldAsync(
        [ID("World")] WorldId id,
        InviteeData invitee,
        string? locale,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new InviteToWorldCommand(id, invitee, locale), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> WithdrawWorldInvitationAsync(
        [ID("World")] WorldId id,
        [ID("Invitation")] InvitationId invitationId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new WithdrawWorldInvitationCommand(id, invitationId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> RestoreWorldInvitationAsync(
        [ID("World")] WorldId id,
        [ID("Invitation")] InvitationId invitationId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new RestoreWorldInvitationCommand(id, invitationId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> ChangeWorldMemberRoleAsync(
        [ID("World")] WorldId id,
        [ID("User")] UserId userId,
        WorldRole role,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new ChangeWorldMemberRoleCommand(id, userId, role), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> RemoveWorldContributorAsync(
        [ID("World")] WorldId id,
        [ID("User")] UserId userId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new RemoveWorldContributorCommand(id, userId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> RestoreWorldContributorAsync(
        [ID("World")] WorldId id,
        [ID("User")] UserId userId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new RestoreWorldContributorCommand(id, userId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<WorldModel> TransferWorldOwnershipAsync(
        [ID("World")] WorldId id,
        [ID("User")] UserId newOwnerId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        WorldModel.From(await mediator.Send(new TransferWorldOwnershipCommand(id, newOwnerId), cancellationToken));
}
