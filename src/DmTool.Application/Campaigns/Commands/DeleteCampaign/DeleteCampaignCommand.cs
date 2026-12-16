using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.DeleteCampaign;

public sealed record DeleteCampaignCommand(CampaignId CampaignId) : ICommand<CampaignId>;
