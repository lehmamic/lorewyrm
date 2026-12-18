using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaignInvitation;

public sealed record RestoreCampaignInvitationCommand(CampaignId CampaignId, InvitationId InvitationId) : ICommand<CampaignResponse>;
