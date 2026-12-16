using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.UpdateCampaignBasics;

public sealed record UpdateCampaignBasicsCommand(
    CampaignId CampaignId,
    CampaignKind Kind,
    string Name,
    string? Pitch,
    string RuleSystemId,
    int StartLevel) : ICommand<CampaignResponse>;
