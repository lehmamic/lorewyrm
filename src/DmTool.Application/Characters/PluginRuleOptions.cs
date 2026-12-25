using System.Text.Json;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

internal static class PluginRuleOptions
{
    public static IReadOnlyDictionary<string, bool> DefaultsOf(string pack)
    {
        using var document = JsonDocument.Parse(pack);

        return document.RootElement.TryGetProperty("ruleOptions", out var options)
            ? options.EnumerateArray().ToDictionary(
                option => option.GetProperty("id").GetString()!,
                option => option.GetProperty("default").GetBoolean(),
                StringComparer.Ordinal)
            : [];
    }

    public static IReadOnlyDictionary<string, bool> Of(string pack, Character character, Campaign? campaign)
    {
        var defaults = DefaultsOf(pack);

        return CharacterRules.PlaysBy(character, campaign)
            ? defaults.ToDictionary(
                option => option.Key,
                option => campaign.RuleOptions.TryGetValue(option.Key, out var set) ? set : option.Value,
                StringComparer.Ordinal)
            : defaults;
    }
}
