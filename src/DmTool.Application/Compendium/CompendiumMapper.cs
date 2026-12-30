using DmTool.Domain.Compendium;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Compendium;

[Mapper]
internal static partial class CompendiumMapper
{
    public static CompendiumEntryResponse ToResponse(
        this CompendiumEntry entry,
        SourceAccess access,
        string locale,
        FacetLabels labels,
        EntryTargets targets,
        RarityLabels rarities,
        IReadOnlyList<string> replacedIds)
    {
        var reading = entry.Read(access);
        var name = reading.Name.Resolve(locale, reading.OriginalLanguage);
        var description = reading.Description?.Resolve(locale, reading.OriginalLanguage);
        var summary = reading.Summary?.Resolve(locale, reading.OriginalLanguage);

        return new CompendiumEntryResponse(
            reading.Id.Value,
            reading.SystemId.Value,
            reading.Type,
            reading.Id.Slug,
            reading.PackId.Value,
            name.Text,
            description?.Text,
            description?.Language ?? name.Language,
            summary?.Text,
            summary?.Language,
            reading.Restricted,
            entry.IsRemoved,
            reading.TextSource,
            [.. reading.Sources.Select(ToResponse)],
            reading.Tags,
            reading.Image?.ImageId.Value,
            reading.Image?.Alt?.Resolve(locale, reading.OriginalLanguage).Text,
            reading.Image?.Credit,
            reading.Rules.Data,
            reading.Rules.Choices,
            reading.Rules.Grants,
            reading.Rules.Rolls,
            reading.Rules.Progression,
            reading.Rules.Prerequisites,
            reading.Rules.Params,
            reading.Rules.Capacity,
            reading.Rules.Contents,
            reading.Rules.RollTable,
            reading.SchemaVersion,
            labels.Of(reading, targets),
            rarities.Of(reading),
            replacedIds,
            reading.Completion is { } completion
                ? new EntryCompletionResponse(completion.PackId.Value, completion.Source.Source, completion.Source.Page, completion.Parts)
                : null);
    }

    public static partial CompendiumEntrySourceResponse ToResponse(this EntrySource source);

    private static string MapKind(SourceKind kind) => kind == SourceKind.Book ? "book" : "srd";
}
