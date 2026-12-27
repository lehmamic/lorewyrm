using DmTool.Application.Sessions.Queries.ListNewSessionLogs;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("NewSessionLog")]
public sealed record NewSessionLogModel(
    [property: ID("SessionLog")] SessionLogId LogId,
    SessionLogKind Kind,
    SessionLogAuthorModel Author,
    [property: GraphQLDescription("The character that keeps the diary.")]
    SessionLogCharacterModel? Character,
    [property: GraphQLDescription("Never the secret part, empty when only that is open.")]
    string Text,
    [property: GraphQLDescription("Since when the others can read the entry.")]
    Instant SharedSince,
    [property: ID("Session")] SessionId SessionId,
    string SessionTitle,
    SessionCampaignModel Campaign)
{
    public static NewSessionLogModel From(NewSessionLogResponse log) =>
        new(
            SessionLogId.From(log.Id),
            log.Kind,
            SessionLogAuthorModel.From(log.Author),
            log.Character is { } character ? SessionLogCharacterModel.From(character) : null,
            log.Text,
            log.SharedSince,
            Domain.Sessions.SessionId.From(log.Session.Id),
            log.Session.Name,
            SessionCampaignModel.From(log.Campaign));
}
