using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Invitations;

public sealed record InvitationTarget(InvitationToken Token, Campaign? Campaign, World? World);
