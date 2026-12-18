using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CampaignAssignment(CampaignId CampaignId, Instant AssignedAt, Instant? EndedAt)
{
    public bool IsOpen => EndedAt is null;
}
