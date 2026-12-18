namespace DmTool.Application.Campaigns;

public sealed record CampaignMembershipResponse(
    IReadOnlyList<CampaignMemberResponse> Members,
    IReadOnlyList<CampaignInvitationResponse> Invitations,
    bool ViewerCanManage);
