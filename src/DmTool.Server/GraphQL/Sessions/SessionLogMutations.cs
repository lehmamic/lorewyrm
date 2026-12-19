using DmTool.Application.Sessions.Commands.AddSessionLog;
using DmTool.Application.Sessions.Commands.DeleteSessionLog;
using DmTool.Application.Sessions.Commands.RestoreSessionLog;
using DmTool.Application.Sessions.Commands.SetSessionLogRelease;
using DmTool.Application.Sessions.Commands.SetSessionLogSecretRelease;
using DmTool.Application.Sessions.Commands.UpdateSessionLog;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[MutationType]
internal static partial class SessionLogMutations
{
    [Error<ValidationError>]
    public static async Task<SessionLogModel> AddSessionLogAsync(
        [ID("Session")] SessionId sessionId,
        SessionLogKind kind,
        string? text,
        string? secret,
        [ID("Character")] CharacterId? characterId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionLogModel.From(await mediator.Send(
            new AddSessionLogCommand(sessionId, kind, text, secret, characterId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Replaces text and character of an own entry. Kind and secret stay when they are null.")]
    public static async Task<SessionLogModel> UpdateSessionLogAsync(
        [ID("SessionLog")] SessionLogId id,
        SessionLogKind? kind,
        string? text,
        string? secret,
        [ID("Character")] CharacterId? characterId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionLogModel.From(await mediator.Send(
            new UpdateSessionLogCommand(id, kind, text, secret, characterId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Shows an own entry of a player to the group, or hides it again.")]
    public static async Task<SessionLogModel> SetSessionLogReleaseAsync(
        [ID("SessionLog")] SessionLogId id,
        bool isReleased,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionLogModel.From(await mediator.Send(new SetSessionLogReleaseCommand(id, isReleased), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Lets players read the secret part of an own game master log once the session has been played, or hides it again.")]
    public static async Task<SessionLogModel> SetSessionLogSecretReleaseAsync(
        [ID("SessionLog")] SessionLogId id,
        bool isReleased,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionLogModel.From(await mediator.Send(
            new SetSessionLogSecretReleaseCommand(id, isReleased), cancellationToken));

    [Error<ValidationError>]
    [ID("SessionLog")]
    public static async Task<SessionLogId> DeleteSessionLogAsync(
        [ID("SessionLog")] SessionLogId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteSessionLogCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<SessionLogModel> RestoreSessionLogAsync(
        [ID("SessionLog")] SessionLogId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        SessionLogModel.From(await mediator.Send(new RestoreSessionLogCommand(id), cancellationToken));
}
