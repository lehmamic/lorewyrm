using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Encounters.Commands.CreateEncounter;

public sealed record CreateEncounterCommand(
    CampaignId CampaignId,
    string Title,
    IReadOnlyList<ArticleId>? SceneIds = null,
    SessionId? SessionId = null,
    IReadOnlyList<CombatantData>? Combatants = null,
    IReadOnlyList<CharacterId>? ParticipantIds = null,
    IReadOnlyList<HazardData>? Hazards = null) : ICommand<EncounterResponse>;
