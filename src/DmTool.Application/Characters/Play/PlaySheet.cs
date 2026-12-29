using System.Text.Json;
using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters.Play;

// What the sheet of the plugin lets a player see and change while playing
internal sealed class PlaySheet
{
    private const string ValuesBind = "values.";
    private const string ResourcesBind = "resources.";
    private const string NotesBind = "notes.";

    private readonly JsonElement _pack;
    private readonly EntryReplacements _replacements;
    private readonly string _locale;
    private readonly List<(JsonElement Section, JsonElement Field)> _fields;

    private PlaySheet(JsonElement pack, EntryReplacements replacements, string locale)
    {
        _pack = pack;
        _replacements = replacements;
        _locale = locale;
        _fields =
        [
            .. PluginTexts.Items(PluginTexts.Field(pack, "sheet"), "sections")
                .SelectMany(section => PluginTexts.Items(section, "fields").Select(field => (section, field))),
        ];
    }

    public static PlaySheet Of(string pack, EntryReplacements replacements, string locale)
    {
        using var document = JsonDocument.Parse(pack);
        return new PlaySheet(document.RootElement.Clone(), replacements, locale);
    }

    // What the inventory offers to add, null without an inventory or a filter
    public JsonElement? ItemFilter => PluginTexts.Field(FieldOf("inventory"), "from");

    public bool HasConditions => FieldOf("conditions") is not null;

    public JsonElement? ConditionFilter => PluginTexts.Field(FieldOf("conditions"), "from");

    public int HighestLevelOf(string conditionId) =>
        PluginTexts.Numbers(FieldOf("conditions"), "levels")
            .Where(level => _replacements.InId(level.Key) == conditionId)
            .Select(level => (int?)level.Value)
            .FirstOrDefault() ?? 1;

    public JsonElement? ItemState(string id) =>
        _fields.Select(found => PluginTexts.Field(found.Field, "itemState"))
            .FirstOrDefault(state => PluginTexts.String(state, "id") == id);

    // Twin of the widgets that write play.values: fields edited in play, toggles, experience and temporary hit points
    public IReadOnlyList<PlayValueKind> Changeable()
    {
        var found = new Dictionary<string, PlayValueKind>(StringComparer.Ordinal);
        foreach (var (_, field) in _fields)
        {
            var widget = PluginTexts.String(field, "widget");
            var bind = PluginTexts.String(field, "bind") ?? string.Empty;
            if (widget == "hit-points" && bind.StartsWith(ResourcesBind, StringComparison.Ordinal))
            {
                var key = bind[ResourcesBind.Length..];
                found.TryAdd($"{key}.temp", new PlayValueKind($"{key}.temp", $"Temporary {LabelOf(field, key)}", 0, null));
            }
            else if (bind.StartsWith(ValuesBind, StringComparison.Ordinal)
                     && (widget is "toggle" or "experience" || PluginTexts.String(field, "edit") == "play"))
            {
                var key = bind[ValuesBind.Length..];
                found.TryAdd(key, new PlayValueKind(
                    key,
                    LabelOf(field, key),
                    widget is "toggle" or "experience" ? 0 : null,
                    widget == "toggle" ? 1 : null,
                    IsRemovedAtZero: widget is "toggle" or "experience"));
            }
        }

        return [.. found.Values];
    }

    // The values the sheet shows as numbers
    public IReadOnlyList<(string Key, string Label)> Headlines() =>
    [
        .. _fields
            .Where(found => PluginTexts.String(found.Field, "widget") is "number" or "stat" or "ability")
            .Select(found => (found.Field, Bind: PluginTexts.String(found.Field, "bind") ?? string.Empty))
            .Where(found => found.Bind.StartsWith(ValuesBind, StringComparison.Ordinal))
            .Select(found => (Key: found.Bind[ValuesBind.Length..], found.Field))
            .DistinctBy(found => found.Key)
            .Select(found => (found.Key, LabelOf(found.Field, found.Key))),
    ];

    public IReadOnlyList<(string Id, string Label)> NoteGroups() =>
    [
        .. _fields
            .Where(found => PluginTexts.String(found.Field, "widget") == "notes"
                            && PluginTexts.String(found.Field, "bind")?.StartsWith(NotesBind, StringComparison.Ordinal) == true)
            .Select(found =>
            {
                var id = PluginTexts.String(found.Field, "bind")![NotesBind.Length..];
                var label = PluginTexts.Of(found.Field, "label", _locale)
                            ?? PluginTexts.Of(found.Section, "label", _locale)
                            ?? id;
                return (id, label);
            })
            .DistinctBy(group => group.id),
    ];

    public string ValueLabel(string key)
    {
        var bound = _fields.Select(found => found.Field).FirstOrDefault(field =>
            PluginTexts.String(field, "bind") is { } bind
            && (bind == ValuesBind + key || bind == ResourcesBind + key));
        return bound.ValueKind == JsonValueKind.Object ? LabelOf(bound, key) : DefinedLabelOf(key) ?? key;
    }

    private JsonElement? FieldOf(string widget) =>
        _fields.Where(found => PluginTexts.String(found.Field, "widget") == widget)
            .Select(found => (JsonElement?)found.Field)
            .FirstOrDefault();

    private string LabelOf(JsonElement field, string key) =>
        DefinedLabelOf(key) ?? PluginTexts.Of(field, "label", _locale) ?? key;

    private string? DefinedLabelOf(string key) =>
        PluginTexts.In(PluginTexts.Field(PluginTexts.Field(PluginTexts.Field(_pack, "values"), key), "label"), _locale);
}
