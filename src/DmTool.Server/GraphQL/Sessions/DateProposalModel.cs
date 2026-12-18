using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("DateProposal")]
public sealed record DateProposalModel(
    [property: ID("DateProposal")] DateProposalId ProposalId,
    LocalDateTime Date,
    [property: GraphQLDescription("The player who proposed the date. Null when it comes from a game master.")]
    SessionVoterModel? ProposedBy,
    IReadOnlyList<SessionVoteModel> Votes)
{
    public static DateProposalModel From(DateProposalResponse proposal) =>
        new(
            DateProposalId.From(proposal.Id),
            proposal.Date,
            proposal.ProposedBy is { } player ? SessionVoterModel.From(player) : null,
            [.. proposal.Votes.Select(SessionVoteModel.From)]);
}
