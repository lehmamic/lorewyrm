namespace DmTool.Domain.Compendium;

public sealed record CompendiumEntryName(
    CompendiumEntryId Id,
    LocalizedText Name,
    string OriginalLanguage,
    IReadOnlyList<EntrySource> Sources,
    IReadOnlyList<VariantName> Variants)
{
    public LocalizedText? Select(SourceAccess access)
    {
        var source = SourceSelection.Select(
            Id.SystemId,
            Sources.Select(candidate => (candidate.Source, candidate.Kind))
                .Concat(Variants.Select(variant => (variant.Source, variant.Kind))),
            access);

        return source is null
            ? null
            : Variants.FirstOrDefault(variant => variant.Source == source)?.Name ?? Name;
    }
}
