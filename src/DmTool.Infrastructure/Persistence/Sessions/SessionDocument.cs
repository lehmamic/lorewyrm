using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionDocument(
    SessionId Id,
    CampaignId CampaignId,
    string Title,
    SessionStatus Status,
    LocalDateTime? Date,
    IReadOnlyList<DateProposalDocument> Proposals,
    ArticleId? StartSceneId,
    IReadOnlyList<ArticleId> ExpectedSceneIds,
    IReadOnlyList<PrepTaskDocument> PrepTasks,
    WorldId? GuestWorldId,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    Instant? PollCancelledAt = null,
    long? Version = null,
    SessionRunDocument? Run = null,
    Instant? PlayedAt = null,
    LocalDateTime? LastDate = null)
{
    public const string CollectionName = "sessions";

    public static SessionDocument From(Session session)
    {
        var plan = session.Plan.Value;

        return new SessionDocument(
            session.Id,
            session.CampaignId,
            session.Title,
            session.Status,
            session.Date,
            [.. session.Proposals.Select(DateProposalDocument.From)],
            plan.StartSceneId,
            plan.ExpectedSceneIds,
            [.. plan.PrepTasks.Select(task => new PrepTaskDocument(task.Id, task.Text, task.IsDone))],
            plan.GuestWorldId,
            session.CreatedAt,
            session.UpdatedAt,
            session.DeletedAt,
            session.PollCancelledAt,
            session.Version,
            SessionRunDocument.From(session.Run.Value),
            session.PlayedAt,
            session.LastDate);
    }

    public Session ToSession() =>
        new(
            Id,
            CampaignId,
            Title,
            Status,
            Date,
            Proposals.Select(proposal => proposal.ToProposal()),
            new SessionPlan(
                StartSceneId,
                ExpectedSceneIds,
                [.. PrepTasks.Select(task => new PrepTask(task.Id, task.Text, task.IsDone))],
                GuestWorldId),
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            PollCancelledAt,
            Version,
            Run?.ToRun(),
            PlayedAt,
            LastDate);
}
