using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaignMember;

public sealed record RestoreCampaignMemberCommand(CampaignId CampaignId, UserId UserId) : ICommand<CampaignResponse>;
