using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumReferences;

public sealed record GetCompendiumReferencesQuery(string? EntryId, string? PackId, string Locale)
    : IQuery<CompendiumReferencesResponse?>;
