using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CampaignAssignmentDocument(CampaignId CampaignId, Instant AssignedAt, Instant? EndedAt)
{
    public static CampaignAssignmentDocument From(CampaignAssignment assignment) =>
        new(assignment.CampaignId, assignment.AssignedAt, assignment.EndedAt);

    public CampaignAssignment ToAssignment() => new(CampaignId, AssignedAt, EndedAt);
}
