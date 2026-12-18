using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.RemoveCampaignMember;

public sealed record RemoveCampaignMemberCommand(CampaignId CampaignId, UserId UserId) : ICommand<CampaignResponse>;
