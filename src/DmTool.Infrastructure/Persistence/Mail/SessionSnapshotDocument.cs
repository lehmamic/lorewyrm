using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed record SessionSnapshotDocument(
    SessionPresence Presence,
    SessionStatus Status,
    LocalDateTime? Date,
    IReadOnlyList<DateProposalId> ProposalIds,
    Instant? PollCancelledAt)
{
    public static SessionSnapshotDocument From(SessionSnapshot snapshot) =>
        new(snapshot.Presence, snapshot.Status, snapshot.Date, [.. snapshot.ProposalIds], snapshot.PollCancelledAt);

    public SessionSnapshot ToSnapshot() => new(Presence, Status, Date, ProposalIds.ToHashSet(), PollCancelledAt);
}
