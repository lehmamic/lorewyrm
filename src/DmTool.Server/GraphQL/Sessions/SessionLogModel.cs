using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionLog")]
public sealed record SessionLogModel(
    [property: ID("SessionLog")] SessionLogId Id,
    SessionLogAuthorModel Author,
    SessionLogKind Kind,
    [property: GraphQLDescription("The character that keeps the diary.")]
    SessionLogCharacterModel? Character,
    string Text,
    [property: GraphQLDescription("The secret part of the game master log. Null when there is none or the viewer may not read it.")]
    string? Secret,
    [property: GraphQLDescription("Whether the author released the entry of a player to the group.")]
    bool IsReleased,
    [property: GraphQLDescription("Whether players read the secret part once the session has been played. Null without a visible secret part.")]
    bool? IsSecretReleased,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public static SessionLogModel From(SessionLogResponse log) =>
        new(
            SessionLogId.From(log.Id),
            SessionLogAuthorModel.From(log.Author),
            log.Kind,
            log.Character is { } character ? SessionLogCharacterModel.From(character) : null,
            log.Text,
            log.Secret,
            log.IsReleased,
            log.IsSecretReleased,
            log.ViewerCanEdit,
            log.CreatedAt,
            log.UpdatedAt);
}
