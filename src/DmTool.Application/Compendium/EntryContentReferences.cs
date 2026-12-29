using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class EntryContentReferences
{
    private const string Replaces = "replaces";

    public static IEnumerable<string> Of(EntryLayer layer, IReadOnlySet<string> wanted) =>
        InMarkdown(
                [
                    layer.Description,
                    layer.Summary,
                    .. layer.Variants.SelectMany(variant => new[] { variant.Description, variant.Summary }),
                ],
                wanted)
            .Concat(InRules(layer.Rules, wanted));

    public static IEnumerable<string> Of(BookSection section, IReadOnlySet<string> wanted) => InMarkdown([section.Text], wanted);

    public static IEnumerable<string> Of(PluginPackEntrySource pack, IReadOnlySet<string> wanted) =>
        pack.Ids
            .Select(id => pack.Find(id)!.Value)
            .Where(entry => entry.ValueKind == JsonValueKind.Object)
            .SelectMany(entry => entry.EnumerateObject())
            .Where(property => property.Name != Replaces)
            .SelectMany(property => InJson(property.Value.GetRawText(), wanted));

    private static IEnumerable<string> InRules(EntryRules rules, IReadOnlySet<string> wanted)
    {
        string?[] documents =
        [
            rules.Data,
            rules.Choices,
            rules.Grants,
            rules.Rolls,
            rules.Progression,
            rules.Prerequisites,
            rules.Params,
            rules.Capacity,
            rules.Contents,
            rules.RollTable,
        ];
        return documents.OfType<string>().SelectMany(json => InJson(json, wanted));
    }

    private static IEnumerable<string> InJson(string json, IReadOnlySet<string> wanted) =>
        EntryReferenceReading.Find(EntryReferenceForm.Json, json, wanted).Select(found => found.EntryId);

    private static IEnumerable<string> InMarkdown(IEnumerable<LocalizedText?> texts, IReadOnlySet<string> wanted) =>
        texts.OfType<LocalizedText>()
            .SelectMany(text => text.Texts.Values)
            .SelectMany(text => EntryReferenceReading.Find(EntryReferenceForm.Markdown, text, wanted))
            .Select(found => found.EntryId);
}
