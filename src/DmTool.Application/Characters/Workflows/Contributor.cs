using System.Text.Json;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters.Workflows;

// What an entry gives a character at its level, without a giving entry nothing
internal sealed record Contributor(
    int Level, JsonElement? Giving, IReadOnlyList<(string Key, JsonElement Choice)> Choices)
{
    public static Contributor Of(JsonElement? entry, JsonElement character, int level) =>
        new(
            level,
            entry,
            entry is { } giving ? [.. PluginPackReferences.OpenEntryChoices(giving, character, level)] : []);

    public IEnumerable<(string Id, string From, string? Role)> Entries(string id, JsonElement character)
    {
        foreach (var grant in Grants(character).Where(grant => PluginTexts.String(grant, "type") == "entry"))
        {
            yield return (grant.GetProperty("entry").GetString()!, id, PluginTexts.String(grant, "as"));
        }

        foreach (var (key, choice) in Choices)
        {
            var role = PluginTexts.String(choice, "type") == "pick" ? PluginTexts.String(choice, "grantAs") : null;
            foreach (var picked in PluginTexts.Strings(SelectionOf(character, key), "entries"))
            {
                yield return (picked, key, role);
            }
        }
    }

    private IEnumerable<JsonElement> Grants(JsonElement character)
    {
        if (Giving is not { } entry)
        {
            return [];
        }

        var (_, steps) = PluginPackReferences.ReachedSteps(entry, character, Level);
        var chosen = Choices.SelectMany(open => ChosenOptions(character, open.Key, open.Choice));
        return steps.Prepend(entry).Concat(chosen).SelectMany(giving => PluginTexts.Items(giving, "grants"));
    }

    private static IEnumerable<JsonElement> ChosenOptions(JsonElement character, string key, JsonElement choice)
    {
        var picked = PluginTexts.Strings(SelectionOf(character, key), "options").ToHashSet(StringComparer.Ordinal);
        var offered = PluginTexts.String(choice, "type") == "table"
            ? PluginTexts.Items(choice, "rows").Select(row => row.GetProperty("result"))
            : PluginTexts.Items(choice, "options");
        return offered.Where(option => picked.Contains(PluginTexts.String(option, "id")!));
    }

    private static JsonElement? SelectionOf(JsonElement character, string key) =>
        PluginTexts.Field(character.GetProperty("choices"), key);
}
