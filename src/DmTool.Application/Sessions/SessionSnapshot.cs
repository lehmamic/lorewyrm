using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionSnapshot(
    SessionStatus Status, LocalDateTime? Date, IReadOnlySet<DateProposalId> ProposalIds, Instant? PollCancelledAt)
{
    public static readonly SessionSnapshot New = new(SessionStatus.Draft, null, new HashSet<DateProposalId>(), null);

    public static SessionSnapshot Of(Session session) =>
        new(
            session.Status,
            session.Date,
            session.Proposals.Select(proposal => proposal.Id).ToHashSet(),
            session.PollCancelledAt);
}
