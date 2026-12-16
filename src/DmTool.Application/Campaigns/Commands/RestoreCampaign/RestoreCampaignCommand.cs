using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.RestoreCampaign;

public sealed record RestoreCampaignCommand(CampaignId CampaignId) : ICommand<CampaignResponse>;
