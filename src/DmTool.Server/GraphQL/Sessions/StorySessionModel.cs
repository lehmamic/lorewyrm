using DmTool.Application.Sessions.Queries.ListCampaignStory;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("StorySession")]
public sealed record StorySessionModel(
    [property: ID("Session")] SessionId SessionId,
    string Title,
    [property: GraphQLDescription("The fixed date in the local time of the group.")]
    LocalDateTime? Date,
    [property: GraphQLDescription("The log of the game masters first, then the entries of the players, each oldest first.")]
    IReadOnlyList<StoryEntryModel> Entries)
{
    public static StorySessionModel From(StorySessionResponse session) =>
        new(
            Domain.Sessions.SessionId.From(session.SessionId),
            session.Title,
            session.Date,
            [.. session.Entries.Select(StoryEntryModel.From)]);
}
