using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;

namespace DmTool.Server.Mcp;

public sealed record OverviewMember(Guid UserId, string? DisplayName, CampaignRole Role)
{
    internal static OverviewMember From(CampaignMemberResponse member) =>
        new(member.UserId, member.DisplayName, member.Role);
}
