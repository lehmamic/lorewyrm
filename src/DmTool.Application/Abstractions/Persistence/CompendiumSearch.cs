using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CompendiumSearch(
    RuleSystemId SystemId,
    SourceAccess Access,
    IReadOnlyList<string> Types,
    string? Text,
    int Skip,
    int Take,
    IReadOnlyList<FacetFilter>? Facets = null,
    string Locale = LocalizedText.Fallback,
    IReadOnlyList<string>? Tags = null,
    IReadOnlyList<string>? AnyTags = null,
    EntryListOrder? Order = null,
    bool HideUnlisted = false,
    bool OnlyRollTables = false);
