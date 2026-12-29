using System.ComponentModel;
using DmTool.Application.Sessions.Commands.AddSessionLog;
using DmTool.Application.Sessions.Commands.DeleteSessionLog;
using DmTool.Application.Sessions.Commands.RestoreSessionLog;
using DmTool.Application.Sessions.Commands.SetSessionLogRelease;
using DmTool.Application.Sessions.Commands.SetSessionLogSecretRelease;
using DmTool.Application.Sessions.Commands.UpdateSessionLog;
using DmTool.Application.Sessions.Logs;
using DmTool.Application.Sessions.Queries.ListSessionLogs;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class SessionLogTools(IMediator mediator)
{
    private const string TextHint =
        "The open text in Markdown. Players read the text of a GameMaster log once the session is marked as played, so keep spoilers out of it.";

    private const string SecretHint =
        "The secret part of a GameMaster log in Markdown, for spoilers and hidden facts. Players read it only after release_session_log_secret.";

    private const string CharacterHint =
        "The id of the player's own character that keeps the Diary (a UUID). Only for the kind Diary.";

    [McpServerTool(Name = "list_session_logs", ReadOnly = true)]
    [Description("Lists the log entries of a session the signed-in user may read: own entries, released entries of players and the logs of game masters. Players see a GameMaster log only after the session has been played.")]
    public async Task<IReadOnlyList<SessionLogResponse>> ListSessionLogs(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListSessionLogsQuery(SessionId.From(sessionId)), cancellationToken));

    [McpServerTool(Name = "add_session_log")]
    [Description("Adds a log entry to a session as the signed-in user. Game masters write the kind GameMaster; get_session returns the played scenes and live notes to start from. In a session that is already marked as played, players read the text at once. Players write Diary, Summary or Notes, which nobody else reads until release_session_log.")]
    public async Task<SessionLogResponse> AddSessionLog(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("GameMaster, Diary, Summary or Notes.")] SessionLogKind kind,
        [Description(TextHint)] string? text = null,
        [Description(SecretHint)] string? secret = null,
        [Description(CharacterHint)] Guid? characterId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new AddSessionLogCommand(SessionId.From(sessionId), kind, text, secret, CharacterOf(characterId)), cancellationToken));

    [McpServerTool(Name = "update_session_log")]
    [Description("Replaces the text and the character of an own log entry. Read it first with list_session_logs and pass what should stay. Kind and secret stay when you leave them out. When isSecretReleased is true, players see a new secret at once.")]
    public async Task<SessionLogResponse> UpdateSessionLog(
        [Description("The id of the log entry (a UUID).")] Guid logId,
        [Description(TextHint)] string text,
        [Description(SecretHint + " An empty text removes it.")] string? secret = null,
        [Description("Diary, Summary or Notes, to change the kind of a player's entry.")] SessionLogKind? kind = null,
        [Description(CharacterHint + " Leaving it out removes the current one.")] Guid? characterId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new UpdateSessionLogCommand(SessionLogId.From(logId), kind, text, secret, CharacterOf(characterId)), cancellationToken));

    [McpServerTool(Name = "delete_session_log", Destructive = true)]
    [Description("Deletes an own log entry; it can be restored with restore_session_log for 30 days.")]
    public async Task<Guid> DeleteSessionLog(
        [Description("The id of the log entry (a UUID).")] Guid logId, CancellationToken cancellationToken) =>
        (await McpErrors.TranslateAsync(() => mediator.Send(
            new DeleteSessionLogCommand(SessionLogId.From(logId)), cancellationToken))).Value;

    [McpServerTool(Name = "restore_session_log")]
    [Description("Restores an own deleted log entry.")]
    public async Task<SessionLogResponse> RestoreSessionLog(
        [Description("The id of the log entry (a UUID).")] Guid logId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new RestoreSessionLogCommand(SessionLogId.From(logId)), cancellationToken));

    [McpServerTool(Name = "release_session_log")]
    [Description("Shows an own Diary, Summary or Notes entry to the whole group, or hides it again. Only with the user's consent.")]
    public async Task<SessionLogResponse> ReleaseSessionLog(
        [Description("The id of the log entry (a UUID).")] Guid logId,
        [Description("False hides the entry again.")] bool isReleased = true,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetSessionLogReleaseCommand(SessionLogId.From(logId), isReleased), cancellationToken));

    [McpServerTool(Name = "release_session_log_secret")]
    [Description("Lets players read the secret part of an own GameMaster log once the session has been played, or hides it again. Only with the user's consent.")]
    public async Task<SessionLogResponse> ReleaseSessionLogSecret(
        [Description("The id of the log entry (a UUID).")] Guid logId,
        [Description("False hides the secret part again.")] bool isReleased = true,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetSessionLogSecretReleaseCommand(SessionLogId.From(logId), isReleased), cancellationToken));

    private static CharacterId? CharacterOf(Guid? id) => id is { } value ? CharacterId.From(value) : null;
}
