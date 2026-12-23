namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed record EntryListAnswer(
    SortedDictionary<string, string> Name,
    string OriginalLanguage,
    IReadOnlyList<string> Tags,
    IReadOnlyList<string> FacetValues,
    IReadOnlyList<string> SortLanguages);
