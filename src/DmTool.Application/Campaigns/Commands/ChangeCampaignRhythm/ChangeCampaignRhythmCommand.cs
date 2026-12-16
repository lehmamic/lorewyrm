using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignRhythm;

public sealed record ChangeCampaignRhythmCommand(CampaignId CampaignId, RhythmData Rhythm) : ICommand<CampaignResponse>;
