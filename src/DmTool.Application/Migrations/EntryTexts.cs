using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Migrations;

internal static partial class EntryTexts
{
    public static IEnumerable<string> FromContentPacks(CompendiumEntry entry) =>
        entry.Layers.Where(layer => layer.Origin != PackOrigin.Plugin).SelectMany(TextsOf);

    private static IEnumerable<string> TextsOf(EntryLayer layer) =>
    [
        .. layer.Variants.Select(variant => variant.Name).Prepend(layer.Name)
            .Concat(layer.Variants.Select(variant => variant.Description).Prepend(layer.Description))
            .Concat(layer.Variants.Select(variant => variant.Summary).Prepend(layer.Summary))
            .OfType<LocalizedText>()
            .SelectMany(text => text.Texts.Values),
        .. layer.Variants.Select(variant => variant.Forms).Prepend(layer.Forms).SelectMany(forms => forms.All),
        .. layer.Tags.Concat(StringsOf(layer.Rules)).Where(text => !Identifier().IsMatch(text)),
    ];

    private static IEnumerable<string> StringsOf(EntryRules rules)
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
        foreach (var json in documents.OfType<string>())
        {
            using var document = JsonDocument.Parse(json);
            foreach (var text in StringsIn(document.RootElement))
            {
                yield return text;
            }
        }
    }

    private static IEnumerable<string> StringsIn(JsonElement element) => element.ValueKind switch
    {
        JsonValueKind.String => [element.GetString()!],
        JsonValueKind.Array => element.EnumerateArray().SelectMany(StringsIn),
        JsonValueKind.Object => element.EnumerateObject().SelectMany(property => StringsIn(property.Value)),
        _ => [],
    };

    [GeneratedRegex(@"^[a-z][A-Za-z0-9-]*\z")]
    private static partial Regex Identifier();
}
