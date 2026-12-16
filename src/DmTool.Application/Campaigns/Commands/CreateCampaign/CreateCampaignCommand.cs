using DmTool.Application.Appearances;
using DmTool.Application.Worlds;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.CreateCampaign;

public sealed record CreateCampaignCommand(
    WorldId? WorldId,
    WorldDraft? NewWorld,
    CampaignKind Kind,
    string Name,
    string? Pitch,
    string RuleSystemId,
    int StartLevel,
    PartyData Party,
    RhythmData Rhythm,
    AppearanceData Appearance) : ICommand<CampaignResponse>;
