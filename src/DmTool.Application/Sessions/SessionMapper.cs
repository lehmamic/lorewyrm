using DmTool.Domain.Sessions;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Sessions;

[Mapper]
internal static partial class SessionMapper
{
    [MapperIgnoreSource(nameof(Session.CampaignId))]
    [MapperIgnoreSource(nameof(Session.Proposals))]
    [MapperIgnoreSource(nameof(Session.LiveProposals))]
    [MapperIgnoreSource(nameof(Session.Plan))]
    [MapperIgnoreSource(nameof(Session.DeletedAt))]
    [MapperIgnoreSource(nameof(Session.IsDeleted))]
    [MapperIgnoreSource(nameof(Session.PollCancelledAt))]
    [MapperIgnoreSource(nameof(Session.Version))]
    public static partial SessionResponse ToResponse(
        this Session session,
        SessionReferenceResponse campaign,
        IReadOnlyList<DateProposalResponse> proposals,
        IReadOnlyList<SessionVoterResponse> voters,
        bool viewerCanEdit,
        bool viewerCanVote,
        SessionPlanResponse? plan);

    public static partial PrepTaskResponse ToResponse(this PrepTask task);

    private static Guid MapSessionId(SessionId id) => id.Value;

    private static Guid MapPrepTaskId(PrepTaskId id) => id.Value;
}
