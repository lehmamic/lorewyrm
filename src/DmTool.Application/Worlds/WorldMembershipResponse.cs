namespace DmTool.Application.Worlds;

public sealed record WorldMembershipResponse(
    IReadOnlyList<WorldMemberResponse> Members,
    IReadOnlyList<WorldInvitationResponse> Invitations,
    bool ViewerCanManage);
