using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

// Not named id, so that Relay never writes the reduced entry over the session log.
[GraphQLName("StoryEntry")]
public sealed record StoryEntryModel(
    [property: ID("SessionLog")] SessionLogId LogId,
    SessionLogKind Kind,
    SessionLogAuthorModel Author,
    [property: GraphQLDescription("The character that keeps the diary.")]
    SessionLogCharacterModel? Character,
    string Text,
    [property: GraphQLDescription("The secret part of the game master log. Null when there is none or it may not be read.")]
    string? Secret,
    [property: GraphQLDescription("Whether the author released the entry of a player to the group.")]
    bool IsReleased,
    [property: GraphQLDescription("Whether players read the secret part. Null without a visible secret part.")]
    bool? IsSecretReleased,
    Instant CreatedAt)
{
    public static StoryEntryModel From(SessionLogResponse log) =>
        new(
            SessionLogId.From(log.Id),
            log.Kind,
            SessionLogAuthorModel.From(log.Author),
            log.Character is { } character ? SessionLogCharacterModel.From(character) : null,
            log.Text,
            log.Secret,
            log.IsReleased,
            log.IsSecretReleased,
            log.CreatedAt);
}
