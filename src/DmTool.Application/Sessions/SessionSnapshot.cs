using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionSnapshot(
    SessionPresence Presence,
    SessionStatus Status,
    LocalDateTime? Date,
    IReadOnlySet<DateProposalId> ProposalIds,
    Instant? PollCancelledAt)
{
    public static readonly SessionSnapshot New =
        new(SessionPresence.New, SessionStatus.Draft, null, new HashSet<DateProposalId>(), null);

    public SessionStatus? KnownStatus => Presence == SessionPresence.Live ? Status : null;

    public LocalDateTime? KnownDate => Presence == SessionPresence.Live ? Date : null;

    public static SessionSnapshot Of(Session session) =>
        new(
            session.IsDeleted ? SessionPresence.Deleted : SessionPresence.Live,
            session.Status,
            session.Date,
            session.Proposals.Select(proposal => proposal.Id).ToHashSet(),
            session.PollCancelledAt);

    public bool HasScheduleOf(SessionSnapshot other) => (KnownStatus, KnownDate) == (other.KnownStatus, other.KnownDate);
}
