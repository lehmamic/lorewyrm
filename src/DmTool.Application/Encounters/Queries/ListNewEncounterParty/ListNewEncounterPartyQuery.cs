using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Encounters.Queries.ListNewEncounterParty;

public sealed record ListNewEncounterPartyQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<EncounterCharacterResponse>>;
