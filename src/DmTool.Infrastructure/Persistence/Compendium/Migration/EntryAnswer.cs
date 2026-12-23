using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

internal sealed record EntryAnswer(
    string PackId,
    string? TextSource,
    SortedDictionary<string, string> Name,
    SortedDictionary<string, string>? Description,
    string OriginalLanguage,
    IReadOnlyList<EntrySource> Sources,
    IReadOnlyList<string> Tags,
    EntryRules Rules,
    IReadOnlyList<EntryFacet> Facets,
    Guid? ImageId,
    SortedDictionary<string, string>? ImageAlt,
    string? ImageCredit,
    bool ServesImage,
    int SchemaVersion,
    EntryListAnswer? Listed)
{
    public static SortedDictionary<string, string>? Texts(LocalizedText? text) =>
        text is null ? null : new SortedDictionary<string, string>(text.Texts.ToDictionary(), StringComparer.Ordinal);

    public string ToComparable() => JsonSerializer.Serialize(this);
}
