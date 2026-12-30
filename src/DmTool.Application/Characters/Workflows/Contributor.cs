using System.Text.Json;
using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters.Workflows;

// What an entry gives a character at its level, without a giving entry nothing
internal sealed record Contributor(
    int Level, JsonElement? Giving, IReadOnlyList<(string Key, JsonElement Choice, int Pick)> Choices, int Pick)
{
    public static Contributor Of(JsonElement? entry, JsonElement character, int level, int pick) =>
        new(
            level,
            entry,
            entry is { } giving ? [.. PluginPackReferences.OpenEntryChoices(giving, character, level, pick)] : [],
            pick);

    public IEnumerable<(string Id, string From, string? Role, int Pick)> Entries(string id, JsonElement character)
    {
        foreach (var (grant, pick) in Grants(character).Where(given => PluginTexts.String(given.Grant, "type") == "entry"))
        {
            yield return (grant.GetProperty("entry").GetString()!, id, PluginTexts.String(grant, "as"), pick);
        }

        foreach (var (key, choice, around) in Choices)
        {
            var role = PluginTexts.String(choice, "type") == "pick" ? PluginTexts.String(choice, "grantAs") : null;
            var picked = PluginTexts.Strings(SelectionOf(character, key), "entries");
            foreach (var (entry, pick) in PickKeys.Numbered(picked))
            {
                yield return (entry, key, role, PickKeys.Within(around, pick));
            }
        }
    }

    private IEnumerable<(JsonElement Grant, int Pick)> Grants(JsonElement character)
    {
        if (Giving is not { } entry)
        {
            return [];
        }

        var (_, steps) = PluginPackReferences.ReachedSteps(entry, character, Level);
        var chosen = Choices.SelectMany(open => PluginPackReferences
            .ChosenOptions(open.Choice, SelectionOf(character, open.Key))
            .Select(one => (Giving: one.Option, Pick: PickKeys.Within(open.Pick, one.Pick))));
        return steps.Prepend(entry).Select(giving => (Giving: giving, Pick))
            .Concat(chosen)
            .SelectMany(from => PluginTexts.Items(from.Giving, "grants").Select(grant => (grant, from.Pick)));
    }

    private static JsonElement? SelectionOf(JsonElement character, string key) =>
        PluginTexts.Field(character.GetProperty("choices"), key);
}
