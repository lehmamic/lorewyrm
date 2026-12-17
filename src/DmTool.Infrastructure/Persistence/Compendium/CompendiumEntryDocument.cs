using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record CompendiumEntryDocument(
    string Id,
    string PackId,
    string SystemId,
    string Type,
    Dictionary<string, string> Name,
    Dictionary<string, string>? Description,
    string OriginalLanguage,
    List<string> Tags,
    List<EntrySourceDocument> Sources,
    List<EntryVariantDocument> Variants,
    EntryImageDocument? Image,
    Guid? ImageId,
    List<string> Untranslated,
    string? Data,
    string? Choices,
    string? Grants,
    string? Rolls,
    string? Progression,
    string? Prerequisites,
    string? Params,
    string? Capacity,
    int SchemaVersion,
    string ContentHash,
    string SearchText,
    Instant? RemovedAt)
{
    public const string CollectionName = "compendiumEntries";

    public static CompendiumEntryDocument From(CompendiumEntry entry) =>
        new(
            entry.Id.Value,
            entry.PackId.Value,
            entry.SystemId.Value,
            entry.Type,
            LocalizedTexts.ToDocument(entry.Name)!,
            LocalizedTexts.ToDocument(entry.Description),
            entry.OriginalLanguage,
            [.. entry.Tags],
            [.. entry.Sources.Select(EntrySourceDocument.From)],
            [.. entry.Variants.Select(EntryVariantDocument.From)],
            entry.Image is null ? null : EntryImageDocument.From(entry.Image),
            entry.Image?.ImageId.Value,
            [.. entry.Untranslated],
            entry.Rules.Data,
            entry.Rules.Choices,
            entry.Rules.Grants,
            entry.Rules.Rolls,
            entry.Rules.Progression,
            entry.Rules.Prerequisites,
            entry.Rules.Params,
            entry.Rules.Capacity,
            entry.SchemaVersion,
            entry.ContentHash,
            SearchTextOf(entry),
            entry.RemovedAt);

    public static string Normalize(string text) => text.Trim().ToLowerInvariant();

    public CompendiumEntry ToEntry() =>
        new(
            CompendiumEntryId.From(Id),
            ContentPackId.From(PackId),
            LocalizedTexts.FromDocument(Name)!,
            LocalizedTexts.FromDocument(Description),
            OriginalLanguage,
            Tags,
            [.. Sources.Select(source => source.ToSource())],
            [.. Variants.Select(variant => variant.ToVariant())],
            Image?.ToImage(),
            Untranslated,
            new EntryRules(Data, Choices, Grants, Rolls, Progression, Prerequisites, Params, Capacity),
            SchemaVersion,
            ContentHash,
            RemovedAt);

    private static string SearchTextOf(CompendiumEntry entry) =>
        Normalize(string.Join(
            '\n',
            entry.Name.Texts.Values
                .Concat(entry.Variants.SelectMany(variant => variant.Name?.Texts.Values ?? []))
                .Concat(entry.Tags)
                .Append(entry.Id.Slug)
                .Distinct(StringComparer.Ordinal)));
}
