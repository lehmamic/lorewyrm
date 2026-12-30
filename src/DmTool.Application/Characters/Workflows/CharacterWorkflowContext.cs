using System.Numerics;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters.Workflows;

internal sealed class CharacterWorkflowContext
{
    private readonly CharacterOptions _options;
    private readonly SourceAccess _access;
    private readonly JsonElement _pack;
    private readonly PackValueNames _names;
    private readonly EntryLevels? _levels;
    private readonly OfferedEntries _offers;

    private CharacterWorkflowContext(
        Character character,
        Campaign? campaign,
        CharacterRuleSet ruleSet,
        RulePlugin plugin,
        CharacterOptions options,
        SourceAccess access,
        CharacterRuleSession session,
        PackValueNames names,
        string locale,
        CancellationToken cancellationToken)
    {
        _options = options;
        _access = access;
        _names = names;
        _offers = new OfferedEntries(options, character.RuleSystemId, plugin, access, session);
        using var document = JsonDocument.Parse(plugin.Pack);
        _pack = document.RootElement.Clone();
        _levels = EntryLevels.Of(_pack);

        var draft = character.RequireDraft();
        Character = character;
        RuleSet = ruleSet;
        Plugin = plugin;
        Session = session;
        Locale = locale;
        Cancellation = cancellationToken;
        Workflow = PluginWorkflow.Find(plugin.Pack, draft.WorkflowId);
        Check = new CharacterStepCheck(session, character, campaign, plugin, Workflow, _offers, locale);
        var traced = CharacterAdditions.AddTo(draft.State, character.Additions);
        Editor = new CharacterDraftEditor(
            JsonNode.Parse(traced)!.AsObject(), StartValues(character.WorkflowBase), FindAsync, _levels, LoadAllAsync);
        Kept = character.WorkflowBase is { } former
            ? Parse(CharacterState.KeptOf(former, Workflow))
            : null;
    }

    public Character Character { get; }

    public CharacterRuleSet RuleSet { get; }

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
        string locale,
        CancellationToken cancellationToken)
    {
        var ruleSet = await rules.ResolveAsync(character, campaign, cancellationToken);
        var plugin = ruleSet.RequirePlugin();
        var access = await options.AccessAsync(character, campaign, cancellationToken);
        return new CharacterWorkflowContext(
            character,
            campaign,
            ruleSet,
            plugin,
            options,
            access,
            engine.Open((ruleSet.SystemId, ruleSet.Major), plugin, access),
            await engine.ValueNames.LoadAsync(ruleSet.SystemId, cancellationToken),
            locale,
            cancellationToken);
    }

    public string Ruled() => Editor.Character.ToJsonString();

    // The additions are only there for the rules, a draft is saved without them
    public string Saved()
    {
        var saved = Editor.Character.DeepClone().AsObject();
        saved.Remove(CharacterAdditions.Property);
        return saved.ToJsonString();
    }

    public JsonElement State() => Parse(Ruled());

    public Task<JsonElement?> FindAsync(string id) => Session.FindEntryAsync(id, Cancellation);

    public Task LoadAllAsync(IReadOnlyCollection<string> ids) => Session.LoadAllAsync(ids, Cancellation);

    public Task<IReadOnlyList<TracedEntry>> TraceAsync() =>
        CharacterTrace.OfAsync(State(), FindAsync, _levels, LoadAllAsync);

    public async Task<IReadOnlySet<string>> OpenChoiceKeysAsync() =>
        (await CharacterTrace.OpenChoicesAsync(State(), FindAsync, _levels, LoadAllAsync))
            .Select(open => open.Key)
            .ToHashSet(StringComparer.Ordinal);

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

    public string ValueLabel(string key) =>
        PluginTexts.ValueLabel(_pack, key, Locale) ?? _names.Find(key, Locale) ?? key;

    public async Task<BigInteger> SpentAsync(CharacterShop shop)
    {
        var spent = BigInteger.Zero;
        foreach (var purchase in CharacterShop.PurchasesOf(State()))
        {
            spent += shop.WorthOf(purchase, await FindAsync(PluginTexts.String(purchase, "id")!)) ?? BigInteger.Zero;
        }

        return spent;
    }

    public bool IsLevelChoice(string key) => _levels?.RunningKey == key;

    public bool IsAddition(string id) => Character.Additions.Any(addition => addition.EntryId.Value == id);

    public string? AdditionOrigin(string id) =>
        Character.Additions.FirstOrDefault(addition => addition.EntryId.Value == id) is { } addition
            ? addition.IsFromGameMaster ? "the game master" : "an addition to the character"
            : null;

    public async Task EnsureNotClosedAsync(IReadOnlyCollection<string> ids)
    {
        var closed = ids.Count == 0 ? null : await _options.ClosedAsync(ids, Plugin, _access, Cancellation);
        if (closed is { Count: > 0 })
        {
            await _options.EnsureAllOpenAsync([.. closed], Character.RuleSystemId, Plugin, _access, Cancellation);
        }
    }

    public async Task<IReadOnlyList<JsonElement>> OfferedAsync(JsonElement? filter) =>
    [
        .. (await _offers.FindAsync(filter, Cancellation))
            .OrderBy(entry => PluginTexts.Of(entry, "name", Locale), StringComparer.OrdinalIgnoreCase)
            .ThenBy(entry => entry.GetProperty("id").GetString(), StringComparer.Ordinal),
    ];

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

    private IReadOnlyDictionary<string, int> StartValues(string? finished)
    {
        if (finished is not null)
        {
            return CharacterState.ValuesOf(finished);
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
