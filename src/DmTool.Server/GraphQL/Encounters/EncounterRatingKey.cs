using DmTool.Domain.Encounters;

namespace DmTool.Server.GraphQL.Encounters;

public sealed record EncounterRatingKey(EncounterId Id, string Locale);
