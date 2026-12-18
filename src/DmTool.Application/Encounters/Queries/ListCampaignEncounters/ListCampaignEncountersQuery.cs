using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Encounters.Queries.ListCampaignEncounters;

public sealed record ListCampaignEncountersQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<EncounterResponse>>;
