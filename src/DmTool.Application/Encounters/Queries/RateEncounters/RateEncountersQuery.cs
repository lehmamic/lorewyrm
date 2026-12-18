using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Queries.RateEncounters;

public sealed record RateEncountersQuery(IReadOnlyList<EncounterId> EncounterIds, string Locale = "en") : IQuery<IReadOnlyList<EncounterRatingResponse>>;
