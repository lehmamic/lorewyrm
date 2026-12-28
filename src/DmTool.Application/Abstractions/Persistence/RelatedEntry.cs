using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record RelatedEntry(
    CompendiumEntryId Id, LocalizedText Name, string OriginalLanguage, IReadOnlyList<EntryFacet> Facets);
