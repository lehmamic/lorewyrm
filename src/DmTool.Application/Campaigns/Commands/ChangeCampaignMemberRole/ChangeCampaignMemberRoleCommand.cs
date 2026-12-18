using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignMemberRole;

public sealed record ChangeCampaignMemberRoleCommand(CampaignId CampaignId, UserId UserId, CampaignRole Role) : ICommand<CampaignResponse>;
