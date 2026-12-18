using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record DateProposalResponse(
    Guid Id, LocalDateTime Date, SessionVoterResponse? ProposedBy, IReadOnlyList<SessionVoteResponse> Votes);
