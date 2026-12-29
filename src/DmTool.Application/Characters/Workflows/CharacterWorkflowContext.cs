using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters.Workflows;

// What the workflow screen of the app knows about the open draft of one character
internal sealed class CharacterWorkflowContext
{
    private const int SearchPage = 200;

    private readonly ICompendiumRepository _compendium;
    private readonly CompendiumEntryLookup _lookup;
    private readonly CharacterOptions _options;
    private readonly SourceAccess _access;
    private readonly JsonElement _pack;

    private CharacterWorkflowContext(
        Character character,
        Campaign? campaign,
        RulePlugin plugin,
        CharacterOptions options,
        SourceAccess access,
        CharacterRuleSession session,
        ICompendiumRepository compendium,
        CompendiumEntryLookup lookup,
        string locale,
        CancellationToken cancellationToken)
    {
        _compendium = compendium;
        _lookup = lookup;
        _options = options;
        _access = access;
        using var document = JsonDocument.Parse(plugin.Pack);
        _pack = document.RootElement.Clone();

        var draft = character.RequireDraft();
        Character = character;
        Plugin = plugin;
        Session = session;
        Locale = locale;
        Cancellation = cancellationToken;
        Workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);
        Check = new CharacterStepCheck(session, character, campaign, plugin, Workflow, locale);
        var finished = character.State is { } state ? JsonNode.Parse(state)!.AsObject() : null;
        Editor = new CharacterDraftEditor(JsonNode.Parse(draft.State)!.AsObject(), StartValues(finished), FindAsync);
        Kept = character.State is { } former
            ? Parse(CharacterState.KeptOf(former, Workflow))
            : null;
    }

    public Character Character { get; }

    public RulePlugin Plugin { get; }

    public PluginWorkflow Workflow { get; }

    public CharacterRuleSession Session { get; }

    public CharacterStepCheck Check { get; }

    public CharacterDraftEditor Editor { get; }

    public string Locale { get; }

    public CancellationToken Cancellation { get; }

    private JsonElement? Kept { get; }

    public static async Task<CharacterWorkflowContext> OpenAsync(
        Character character,
        Campaign? campaign,
        CharacterRules rules,
        CharacterOptions options,
        CharacterRuleEngine engine,
        ICompendiumRepository compendium,
        string locale,
        CancellationToken cancellationToken)
    {
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var access = await options.AccessAsync(character, campaign, cancellationToken);
        return new CharacterWorkflowContext(
            character,
            campaign,
            plugin,
            options,
            access,
            engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, access),
            compendium,
            engine.StoredEntries,
            locale,
            cancellationToken);
    }

    // The draft as the plugin gets it, with the additions of the character
    public string Ruled() => CharacterAdditions.AddTo(Editor.Character.ToJsonString(), Character.Additions);

    public JsonElement State() => Parse(Ruled());

    public Task<JsonElement?> FindAsync(string id) => Session.FindEntryAsync(id, Cancellation);

    public async Task<string> NameOfAsync(string id) =>
        await FindAsync(id) is { } entry ? PluginTexts.Of(entry, "name", Locale) ?? id : id;

    public IReadOnlyList<string> KeptEntries => PluginTexts.Strings(Kept, "entries");

    public IReadOnlyList<string> KeptPicks(string key)
    {
        var selection = PluginTexts.Field(PluginTexts.Field(Kept, "choices"), key);
        return
        [
            .. PluginTexts.Strings(selection, "options"),
            .. PluginTexts.Strings(selection, "entries"),
            .. PluginTexts.Numbers(selection, "assign").Keys,
            .. PluginTexts.Numbers(selection, "spend").Where(spent => spent.Value > 0).Select(spent => spent.Key),
        ];
    }

    public JsonElement? ValueDefinition(string key) => PluginTexts.Field(PluginTexts.Field(_pack, "values"), key);

    public string ValueLabel(string key) => PluginTexts.In(PluginTexts.Field(ValueDefinition(key), "label"), Locale) ?? key;

    public bool IsAddition(string id) => Character.Additions.Any(addition => addition.EntryId.Value == id);

    public string? AdditionOrigin(string id) =>
        Character.Additions.FirstOrDefault(addition => addition.EntryId.Value == id) is { } addition
            ? addition.IsFromGameMaster ? "the game master" : "an addition to the character"
            : null;

    // Refuses an entry of a book that is not open to the character, like a save does
    public async Task EnsureNotClosedAsync(string id)
    {
        if ((await ClosedAsync([id])).Count > 0)
        {
            await _options.EnsureAllOpenAsync([id], Character.RuleSystemId, Plugin, _access, Cancellation);
        }
    }

    // Twin of the entry search of the app: the pack and the compendium entries open to the character
    public async Task<IReadOnlyList<JsonElement>> OfferedAsync(JsonElement? filter)
    {
        var renamed = await _lookup.LoadReplacementsAsync(Character.RuleSystemId, Plugin, Cancellation);
        var parsed = filter is { } declared
            ? PluginEntryFilter.Parse(renamed.InJson(declared))
            : new PluginEntryFilter(null, null, null, null, null);
        var pack = PluginPackEntrySource.Of(Plugin);
        var ids = pack.Ids.Where(id => pack.Find(id) is { } entry && Matches(parsed, entry)).ToList();
        if (parsed.Ids is { } wanted)
        {
            ids.AddRange(wanted);
        }
        else
        {
            ids.AddRange(await SearchAsync(parsed));
        }

        var closed = await ClosedAsync(ids);
        string[] open = [.. ids.Where(id => !closed.Contains(id)).Distinct(StringComparer.Ordinal)];
        await Session.LoadAllAsync(open, Cancellation);

        var offered = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var id in open)
        {
            if (await FindAsync(id) is { } entry && Matches(parsed, entry))
            {
                offered[entry.GetProperty("id").GetString()!] = entry;
            }
        }

        return
        [
            .. offered.Values
                .OrderBy(entry => PluginTexts.Of(entry, "name", Locale), StringComparer.OrdinalIgnoreCase)
                .ThenBy(entry => entry.GetProperty("id").GetString(), StringComparer.Ordinal),
        ];
    }

    public async Task<JsonElement> DescribeAsync(IReadOnlyCollection<string> ids)
    {
        if (ids.Count == 0)
        {
            return Parse("{}");
        }

        var request = new JsonObject { ["entries"] = new JsonArray([.. ids.Select(id => (JsonNode)id)]) };
        var response = await Session.InvokeAsync(
            PluginOperation.DescribeOptions,
            (RulePluginSchemas.OptionDescriptionRequest, JsonSerializer.SerializeToElement(request)),
            RulePluginSchemas.OptionDescriptions,
            0,
            Locale,
            Cancellation);
        return response.Result;
    }

    private static JsonElement Parse(string json)
    {
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private static bool Matches(PluginEntryFilter filter, JsonElement entry) =>
        filter.Matches(
            entry.GetProperty("id").GetString()!,
            entry.GetProperty("type").GetString()!,
            PluginTexts.Strings(entry, "tags"));

    private async Task<IReadOnlyList<string>> SearchAsync(PluginEntryFilter filter)
    {
        var found = new List<string>();
        while (true)
        {
            var page = await _compendium.SearchAsync(
                new CompendiumSearch(
                    Character.RuleSystemId,
                    _access,
                    filter.Types ?? [],
                    Text: null,
                    found.Count,
                    SearchPage,
                    Tags: filter.Tags,
                    AnyTags: filter.AnyTags),
                Cancellation);
            found.AddRange(page.Entries.Select(entry => entry.Id.Value));
            if (page.Entries.Count == 0 || found.Count >= page.TotalCount)
            {
                return found;
            }
        }
    }

    // A stored entry of a closed book is not offered, also where the pack has one of the same id
    private async Task<HashSet<string>> ClosedAsync(IReadOnlyCollection<string> ids) =>
        (await _lookup.FindAsync(
            [.. ids.Where(CompendiumEntryId.IsValid).Select(CompendiumEntryId.From)], Cancellation, Plugin))
            .Where(found => !found.Value.IsRemoved && found.Value.IsLocked(_access))
            .Select(found => found.Key.Value)
            .ToHashSet(StringComparer.Ordinal);

    // The values the draft started with, what a selection wrote goes back to them
    private Dictionary<string, int> StartValues(JsonObject? finished)
    {
        if (finished?["values"] is JsonObject values)
        {
            return values.ToDictionary(value => value.Key, value => value.Value!.GetValue<int>(), StringComparer.Ordinal);
        }

        return PluginTexts.Field(_pack, "values") is { } definitions
            ? definitions.EnumerateObject()
                .Where(definition => definition.Value.TryGetProperty("default", out _))
                .ToDictionary(
                    definition => definition.Name,
                    definition => definition.Value.GetProperty("default").GetInt32(),
                    StringComparer.Ordinal)
            : new Dictionary<string, int>(StringComparer.Ordinal);
    }
}
