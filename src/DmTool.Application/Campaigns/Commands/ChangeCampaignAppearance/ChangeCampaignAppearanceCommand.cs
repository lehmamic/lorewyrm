using DmTool.Application.Appearances;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignAppearance;

public sealed record ChangeCampaignAppearanceCommand(CampaignId CampaignId, AppearanceData Appearance) : ICommand<CampaignResponse>;
