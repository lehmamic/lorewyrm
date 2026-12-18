using DmTool.Application.Invitations;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.InviteToCampaign;

public sealed record InviteToCampaignCommand(CampaignId CampaignId, InviteeData Invitee, CampaignRole Role, string? Locale)
    : ICommand<CampaignResponse>;
