using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class EntryReferenceReading
{
    public static IEnumerable<EntryIdOccurrence> Find(
        EntryReferenceForm form, string value, IReadOnlySet<string> wanted) =>
        form switch
        {
            EntryReferenceForm.Id => InId(value, wanted),
            EntryReferenceForm.Json => InJson(value, wanted),
            _ => InMarkdown(value, wanted),
        };

    private static IEnumerable<EntryIdOccurrence> InId(string value, IReadOnlySet<string> wanted) =>
        EntryReferenceSyntax.IdOf(value) is var id && wanted.Contains(id) ? [new EntryIdOccurrence(id, IsLink: false)] : [];

    private static IEnumerable<EntryIdOccurrence> InMarkdown(string text, IReadOnlySet<string> wanted) =>
        EntryReferenceSyntax.LinkedIds(text).Where(wanted.Contains).Select(id => new EntryIdOccurrence(id, IsLink: true));

    private static List<EntryIdOccurrence> InJson(string json, IReadOnlySet<string> wanted)
    {
        using var document = JsonDocument.Parse(json);
        var found = new List<EntryIdOccurrence>();
        Read(document.RootElement);
        return found;

        void Read(JsonElement element)
        {
            switch (element.ValueKind)
            {
                case JsonValueKind.Object:
                    foreach (var property in element.EnumerateObject())
                    {
                        found.AddRange(InId(property.Name, wanted));
                        Read(property.Value);
                    }

                    break;
                case JsonValueKind.Array:
                    foreach (var item in element.EnumerateArray())
                    {
                        Read(item);
                    }

                    break;
                case JsonValueKind.String:
                    var text = element.GetString()!;
                    var whole = InId(text, wanted).ToArray();
                    found.AddRange(whole.Length > 0 ? whole : InMarkdown(text, wanted));
                    break;
            }
        }
    }
}
