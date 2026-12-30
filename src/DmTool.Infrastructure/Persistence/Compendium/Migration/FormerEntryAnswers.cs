using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Infrastructure.Persistence.Compendium.Migration;

// Why: a frozen copy of the selection before layers. It must not call the code it is compared with.
internal static class FormerEntryAnswers
{
    public static EntryState StateOf(CompendiumEntryDocument document) =>
        new(
            document.Id,
            document.PackId,
            EntryState.NameOf(new LocalizedText(document.Name)),
            document.Untranslated,
            document.ContentHash,
            EntryState.Milliseconds(document.RemovedAt),
            document.RemovedAt is null
                ? EntryState.Counted(document.Sources.Select(source => source.Source)
                    .Concat(document.Variants.Select(variant => variant.Source)))
                : []);

    public static EntryAnswer Of(CompendiumEntryDocument document, SourceAccess access)
    {
        var system = RuleSystemId.From(document.SystemId);
        var name = new LocalizedText(document.Name);
        var source = SelectSource(document, system, access);
        var variant = source is null ? null : document.Variants.FirstOrDefault(candidate => candidate.Source == source);
        var isLocked = source is null;

        var shownName = variant?.Name is { } own ? new LocalizedText(own) : name;
        var description = isLocked ? null : variant is null ? document.Description : variant.Description;
        var primary = document.Sources[0];
        var showsImage = document.Image is not null && access.IsUnlocked(system, primary.Source, primary.Kind);

        return new EntryAnswer(
            document.PackId,
            source,
            EntryAnswer.Texts(shownName)!,
            description is null ? null : EntryAnswer.Texts(new LocalizedText(description)),
            document.OriginalLanguage,
            [.. document.Sources.Select(entrySource => new EntrySource(entrySource.Source, entrySource.Kind, entrySource.Page))],
            isLocked ? [] : document.Tags,
            isLocked
                ? new EntryRules(null, null, null, null, null, null, null, null)
                : new EntryRules(
                    document.Data,
                    document.Choices,
                    document.Grants,
                    document.Rolls,
                    document.Progression,
                    document.Prerequisites,
                    document.Params,
                    document.Capacity,
                    document.Contents,
                    document.RollTable),
            isLocked ? [] : [.. (document.FacetValues ?? []).Select(Facet)],
            showsImage ? document.Image!.ImageId : null,
            showsImage && document.Image!.Alt is { } alt ? EntryAnswer.Texts(new LocalizedText(alt)) : null,
            showsImage ? document.Image!.Credit : null,
            showsImage,
            document.SchemaVersion,
            isLocked || document.RemovedAt is not null
                ? null
                : new EntryListAnswer(
                    EntryAnswer.Texts(shownName)!,
                    document.OriginalLanguage,
                    document.Tags,
                    document.FacetValues ?? [],
                    SortLanguages(document, shownName)));
    }

    private static string? SelectSource(CompendiumEntryDocument document, RuleSystemId system, SourceAccess access) =>
        document.Sources.Select(source => (source.Source, source.Kind))
            .Concat(document.Variants.Select(variant => (variant.Source, variant.Kind)))
            .Distinct()
            .Where(candidate => access.IsUnlocked(system, candidate.Source, candidate.Kind))
            .OrderByDescending(candidate => candidate.Kind == SourceKind.Book)
            .Select(candidate => candidate.Source)
            .FirstOrDefault();

    private static string[] SortLanguages(CompendiumEntryDocument document, LocalizedText shownName) =>
        [
            .. document.Name.Keys
                .Concat(shownName.Texts.Keys)
                .Concat(document.Untranslated)
                .Append(document.OriginalLanguage)
                .Append("en")
                .Select(language => language.Split('-')[0])
                .Distinct(StringComparer.Ordinal)
                .Order(StringComparer.Ordinal),
        ];

    private static EntryFacet Facet(string value)
    {
        var parts = value.Split('=', 2);
        return parts.Length == 2 ? new EntryFacet(parts[0], parts[1]) : throw new FormatException($"'{value}' is no facet value.");
    }
}
