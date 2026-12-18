using DmTool.Domain.Campaigns;
using DmTool.Domain.Invitations;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.WithdrawCampaignInvitation;

public sealed record WithdrawCampaignInvitationCommand(CampaignId CampaignId, InvitationId InvitationId) : ICommand<CampaignResponse>;
