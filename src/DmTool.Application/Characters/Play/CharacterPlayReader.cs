using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters.Play;

// What the sheet of the app shows of one finished character
internal sealed class CharacterPlayReader(
    PlayContext context, PlaySheet sheet, CharacterRuleSession session, string locale, CancellationToken cancellationToken)
{
    private Character Character => context.Character;

    private JsonObject Play => CharacterPlay.Read(Character.Play);

    public PlaySheet Sheet => sheet;

    public static JsonObject? StatsOf(CharacterCalculation? calculation) =>
        calculation is null ? null : JsonNode.Parse(calculation.Stats)!.AsObject();

    public async Task<string> NameOfAsync(string entryId) =>
        await session.FindEntryAsync(entryId, cancellationToken) is { } entry
            ? PluginTexts.Of(entry, "name", locale) ?? entryId
            : entryId;

    public async Task<IReadOnlyList<PlayItemResponse>> ItemsAsync()
    {
        var calculated = StatsOf(Character.Calculation)?[CharacterPlay.Inventory] as JsonObject;
        var entries = InventoryEntry.Read(
            CharacterPlay.InventoryOf(Character) ?? [], calculated, Play[CharacterPlay.InventoryOrder] as JsonArray);
        var items = new List<PlayItemResponse>(entries.Count);
        foreach (var entry in entries)
        {
            var on = ItemStates.On(entry.Item);
            var name = entry.Entry is { } id ? await NameOfAsync(id) : entry.Name ?? entry.Id;
            items.Add(new PlayItemResponse(
                entry.Id,
                name,
                entry.Entry,
                entry.Quantity,
                entry.IsEquipped,
                entry.Slot,
                entry.Note,
                [.. entry.OfferedStates.Select(state => new PlayItemStateResponse(
                    state,
                    PluginTexts.Of(sheet.ItemState(state) ?? default, "label", locale) ?? state,
                    on.Contains(state),
                    PluginTexts.In(Lock(entry, state), locale)))]));
        }

        return items;
    }

    public IReadOnlyList<PlayResourceResponse> Resources()
    {
        var used = Play["used"] as JsonObject;
        return
        [
            .. MaximaOf(Character.Calculation)
                .Where(resource => resource.Value > 0)
                .Select(resource => new PlayResourceResponse(
                    resource.Key,
                    sheet.ValueLabel(resource.Key),
                    resource.Value,
                    resource.Value - Math.Min(resource.Value, (int?)used?[resource.Key] ?? 0))),
        ];
    }

    public int? ValueOf(string key)
    {
        if (Play["values"]?[key] is { } tracked)
        {
            return tracked.GetValue<int>();
        }

        var calculated = StatsOf(Character.Calculation)?["values"]?[key];
        var chosen = JsonNode.Parse(Character.RequireFinishedState())!["values"]?[key];
        return (int?)(calculated ?? chosen);
    }

    public IReadOnlyList<PlayValueResponse> Values() =>
    [
        .. sheet.Changeable().Select(value => new PlayValueResponse(value.Key, value.Label, ValueOf(value.Key))),
    ];

    public async Task<IReadOnlyList<PlayConditionResponse>> ConditionsAsync()
    {
        var conditions = new List<PlayConditionResponse>();
        foreach (var (id, level) in Play["conditions"] as JsonObject ?? [])
        {
            conditions.Add(new PlayConditionResponse(id, await NameOfAsync(id), level!.GetValue<int>()));
        }

        return conditions;
    }

    public string Notes() => (string?)Play[CharacterPlay.Notes] ?? string.Empty;

    public IReadOnlyList<PlayNoteGroupResponse> NoteGroups()
    {
        var stored = Play[CharacterPlay.NoteGroups] as JsonObject ?? [];
        var declared = sheet.NoteGroups();
        return
        [
            .. declared.Select(group => new PlayNoteGroupResponse(group.Id, group.Label, (string?)stored[group.Id] ?? "")),
            .. stored.Where(group => declared.All(one => one.Id != group.Key))
                .Select(group => new PlayNoteGroupResponse(group.Key, group.Key, (string)group.Value!)),
        ];
    }

    public IReadOnlyList<PlayValueResponse> Calculated()
    {
        var values = StatsOf(Character.Calculation)?["values"];
        return
        [
            .. sheet.Headlines()
                .Where(headline => values?[headline.Key] is not null)
                .Select(headline => new PlayValueResponse(headline.Key, headline.Label, (int)values![headline.Key]!)),
        ];
    }

    // Every calculated value and the maximum of every resource that the change moved
    public IReadOnlyList<CalculatedChangeResponse> CalculatedChanges(CharacterCalculation? before)
    {
        var former = NumbersOf(before);
        var current = NumbersOf(Character.Calculation);
        return
        [
            .. former.Keys.Union(current.Keys)
                .Where(key => former.GetValueOrDefault(key) != current.GetValueOrDefault(key))
                .Order(StringComparer.Ordinal)
                .Select(key => new CalculatedChangeResponse(
                    key,
                    key.EndsWith(".max", StringComparison.Ordinal)
                        ? sheet.ValueLabel(key[..^4])
                        : sheet.ValueLabel(key),
                    former.GetValueOrDefault(key),
                    current.GetValueOrDefault(key))),
        ];
    }

    // Twin of shownAttacks of the app
    public IReadOnlyList<PlayAttackResponse> Attacks(CharacterCalculation? calculation)
    {
        if (calculation is null
            || (calculation.Rolls.GetValueOrDefault(locale) ?? calculation.Rolls.GetValueOrDefault("en")) is not { } json)
        {
            return [];
        }

        using var document = JsonDocument.Parse(json);
        var rolls = document.RootElement.EnumerateArray().ToList();
        var attacks = new List<PlayAttackResponse>();
        foreach (var roll in rolls)
        {
            var type = PluginTexts.String(roll, "type");
            var entry = PluginTexts.String(roll, "entry");
            IReadOnlyList<JsonElement> damage = type is "attack" or "save"
                ? PluginTexts.Field(roll, "damage") is not null
                    ? [.. PluginTexts.Items(roll, "damage")]
                    : [.. rolls.Where(one => entry is not null && PluginTexts.String(one, "entry") == entry
                                                               && PluginTexts.String(one, "type") == "damage")]
                : [];
            if (entry is null || !(type == "attack" || (type == "save" && damage.Count > 0)))
            {
                continue;
            }

            var id = PluginTexts.String(roll, "id")!;
            var texts = damage.Select(one =>
                $"{PluginTexts.String(one, "text")} {PluginTexts.String(one, "damageType")}".Trim());
            attacks.Add(new PlayAttackResponse(
                id,
                PluginTexts.String(roll, "label") ?? id,
                string.Join("; ", texts.Prepend(PluginTexts.String(roll, "text")!))));
        }

        return attacks;
    }

    private static Dictionary<string, int> MaximaOf(CharacterCalculation? calculation) =>
        (StatsOf(calculation)?["resources"] as JsonObject ?? [])
            .ToDictionary(resource => resource.Key, resource => (int)resource.Value!["max"]!, StringComparer.Ordinal);

    private static Dictionary<string, int?> NumbersOf(CharacterCalculation? calculation)
    {
        var numbers = (StatsOf(calculation)?["values"] as JsonObject ?? [])
            .ToDictionary(value => value.Key, value => (int?)value.Value!.GetValue<int>(), StringComparer.Ordinal);
        foreach (var (key, max) in MaximaOf(calculation))
        {
            numbers[$"{key}.max"] = max;
        }

        return numbers;
    }

    private static JsonElement? Lock(InventoryEntry entry, string state) =>
        entry.Known?["stateLocks"]?[state] is { } reason
            ? JsonSerializer.SerializeToElement(reason)
            : null;
}
