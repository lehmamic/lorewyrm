using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("Session")]
public sealed record SessionModel(
    SessionId Id,
    SessionCampaignModel Campaign,
    string Title,
    SessionStatus Status,
    [property: GraphQLDescription("The fixed date in the local time of the group.")]
    LocalDateTime? Date,
    [property: GraphQLDescription("The dates of the poll, earliest first. Kept after the poll has ended.")]
    IReadOnlyList<DateProposalModel> Proposals,
    [property: GraphQLDescription("The players of the campaign, who vote on the dates.")]
    IReadOnlyList<SessionVoterModel> Voters,
    bool CanReopenPoll,
    bool ViewerCanEdit,
    bool ViewerCanVote,
    [property: GraphQLDescription("The preparation of the game master. Null for players.")]
    SessionPlanModel? Plan,
    [property: GraphQLDescription("What happens while the session is run. Null for players.")]
    SessionRunModel? Run,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public static SessionModel From(SessionResponse session) =>
        new(
            SessionId.From(session.Id),
            SessionCampaignModel.From(session.Campaign),
            session.Title,
            session.Status,
            session.Date,
            [.. session.Proposals.Select(DateProposalModel.From)],
            [.. session.Voters.Select(SessionVoterModel.From)],
            session.CanReopenPoll,
            session.ViewerCanEdit,
            session.ViewerCanVote,
            session.Plan is { } plan ? SessionPlanModel.From(plan) : null,
            session.Run is { } run ? SessionRunModel.From(run) : null,
            session.CreatedAt,
            session.UpdatedAt);
}
