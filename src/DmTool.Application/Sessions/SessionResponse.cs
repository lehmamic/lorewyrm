using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionResponse(
    Guid Id,
    SessionReferenceResponse Campaign,
    string Title,
    SessionStatus Status,
    LocalDateTime? Date,
    IReadOnlyList<DateProposalResponse> Proposals,
    IReadOnlyList<SessionVoterResponse> Voters,
    bool CanReopenPoll,
    bool ViewerCanEdit,
    bool ViewerCanVote,
    SessionPlanResponse? Plan,
    SessionRunResponse? Run,
    Instant CreatedAt,
    Instant? UpdatedAt);
