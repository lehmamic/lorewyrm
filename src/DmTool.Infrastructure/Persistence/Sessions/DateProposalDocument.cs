using System.Collections.Immutable;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record DateProposalDocument(
    DateProposalId Id,
    LocalDateTime Date,
    UserId? ProposedBy,
    IReadOnlyList<DateVoteDocument> Votes,
    Instant? RemovedAt)
{
    public static DateProposalDocument From(DateProposal proposal) =>
        new(
            proposal.Id,
            proposal.Date,
            proposal.ProposedBy,
            [.. proposal.Votes.Select(vote => new DateVoteDocument(vote.Key, vote.Value))],
            proposal.RemovedAt);

    public DateProposal ToProposal() =>
        new(Id, Date, ProposedBy, Votes.ToImmutableDictionary(vote => vote.UserId, vote => vote.Vote), RemovedAt);
}
