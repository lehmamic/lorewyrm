using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Commands.ChangeCharacterStep;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Queries.GetCharacterWorkflow;
using DmTool.Application.Characters.Queries.ListCharacterWorkflows;
using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

internal sealed class CharacterWorkflowFixture
{
    public const string System = "orchard-game";
    public const string Tree = "orchard-game:kind:tree";
    public const string Bush = "orchard-game:kind:bush";
    public const string Rake = "orchard-game:tool:rake";
    public const string Lantern = "orchard-game:tool:lantern";
    public const string Basket = "orchard-game:gear:basket";
    public const string Arrow = "orchard-game:goods:arrow";
    public const string Herb = Tree + "#herb";
    public const string Tool = Tree + "#tool";
    public const string Way = Tree + "#path";
    public const string Study = Tree + "#study";

    private const string Pack =
        """
        {
          "values": {
            "might": { "label": { "en": "Might" }, "min": 1, "max": 18, "default": 8 },
            "wit": { "label": { "en": "Wit" }, "min": 1, "max": 18, "default": 8 }
          },
          "entries": [
            { "id": "orchard-game:kind:tree", "type": "kind", "name": { "en": "Tree", "de": "Baum" }, "summary": { "en": "Tall." },
              "choices": [
                { "id": "herb", "type": "pick", "count": { "min": 1, "max": 2 }, "label": { "en": "Herb" }, "options": [
                  { "id": "sage", "label": { "en": "Sage" } }, { "id": "mint", "label": { "en": "Mint" } },
                  { "id": "rue", "label": { "en": "Rue" } } ] },
                { "id": "tool", "type": "pick", "count": 1, "label": { "en": "Tool" }, "from": { "types": ["tool"] } },
                { "id": "path", "type": "pick", "count": 1, "label": { "en": "Path" }, "options": [
                  { "id": "scholar", "label": { "en": "Scholar" }, "grants": [ { "type": "choice", "choice":
                    { "id": "study", "type": "pick", "count": 1, "label": { "en": "Study" }, "options": [
                      { "id": "runes", "label": { "en": "Runes" } }, { "id": "maps", "label": { "en": "Maps" } } ] } } ] },
                  { "id": "wanderer", "label": { "en": "Wanderer" } } ] }
              ] },
            { "id": "orchard-game:kind:bush", "type": "kind", "name": { "en": "Bush" } },
            { "id": "orchard-game:tool:rake", "type": "tool", "name": { "en": "Rake" } },
            { "id": "orchard-game:yard:drill", "type": "yard", "name": { "en": "Yard" },
              "choices": [
                { "id": "drills", "type": "pick", "count": { "min": 0, "max": 3 }, "options": [
                  { "id": "bold", "label": { "en": "Bold" }, "grants": [ { "type": "choice", "choice":
                    { "id": "focus", "type": "pick", "count": 1, "options": [ { "id": "left" }, { "id": "right" } ] } } ] },
                  { "id": "calm", "label": { "en": "Calm" } } ] },
                { "id": "boons", "type": "pick", "count": { "min": 0, "max": 3 }, "from": { "types": ["boon"] } }
              ] },
            { "id": "orchard-game:boon:spark", "type": "boon", "name": { "en": "Spark" },
              "choices": [ { "id": "aim", "type": "pick", "count": 1, "options": [ { "id": "high" }, { "id": "low" } ] } ] },
            { "id": "orchard-game:goods:arrow", "type": "goods", "name": { "en": "Arrow" },
              "data": { "cost": { "amount": 1, "currency": "mk" },
                "packs": [ { "n": 20, "cost": { "amount": 2, "currency": "mk" } } ] } },
            { "id": "orchard-game:gear:basket", "type": "gear", "name": { "en": "Basket" },
              "description": { "en": "**Weight:** 1\n\nHolds [apples](x)." } }
          ],
          "workflows": [
            { "id": "create", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "kind", "label": { "en": "Kind" }, "kind": "select-entry", "entries": { "types": ["kind"] } },
              { "id": "traits", "label": { "en": "Traits" }, "kind": "choices", "hideEmpty": true },
              { "id": "gifts", "label": { "en": "Gifts" }, "kind": "custom", "choices": [
                { "id": "scores", "type": "assign", "label": { "en": "Scores" }, "targets": ["might", "wit"], "patterns": [[2, 1], [1, 1]] },
                { "id": "luck", "type": "roll", "label": { "en": "Luck" }, "targets": ["might", "wit"], "dice": "3d6", "arrange": "free" },
                { "id": "lot", "type": "table", "label": { "en": "Lot" }, "dice": ["1d4"], "rows": [
                  { "when": [1], "result": { "id": "key", "label": { "en": "Key" } } },
                  { "when": [{ "min": 2, "max": 3 }], "result": { "id": "coin", "label": { "en": "Coin" } } } ] },
                { "id": "points", "type": "budget", "label": { "en": "Points" }, "budget": 4, "items": [
                  { "target": "might", "min": 8, "costs": [0, 1, 2, 4] }, { "target": "wit", "min": 8, "costs": [0, 1, 2, 4] } ] }
              ] },
              { "id": "abilities", "label": { "en": "Abilities" }, "kind": "values", "values": ["might"] },
              { "id": "story", "label": { "en": "Story" }, "kind": "text", "fields": [
                { "id": "motto", "label": { "en": "Motto" }, "maxLength": 10 } ] },
              { "id": "gear", "label": { "en": "Gear" }, "kind": "equipment", "entries": { "types": ["gear"] } }
            ] },
            { "id": "grow", "kind": "advance", "label": { "en": "Grow" },
              "entryLevels": { "choice": "rise", "entries": { "types": ["kind"] } }, "steps": [ { "id": "traits", "kind": "choices" } ] },
            { "id": "bloom", "kind": "custom", "label": { "en": "Bloom" }, "when": { "value": "level", "min": 5 },
              "steps": [ { "id": "traits", "kind": "choices" } ] }
          ]
        }
        """;

    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    public CharacterWorkflowFixture()
    {
        Context.Has(PluginOf(System, pack: Pack));
        Context.SignedIn = Owner;
        Context.SourceAccess.System = RuleSystemId.From(System);
        Context.Compendium.Seed(CompendiumEntryFactory.Entry(
            Lantern, name: CompendiumEntryFactory.Text("Lantern"),
            sources: [new EntrySource(CompendiumEntryFactory.Book, SourceKind.Book, null)]));

        Answer(PluginOperation.ValidateStep, _ => "[]");
        Answer(PluginOperation.Options, request => OptionsByStep.GetValueOrDefault(request.GetProperty("step").GetString()!, "{}"));
        Answer(PluginOperation.DescribeOptions, _ => "{}");
    }

    public const string Shop =
        """
        {"shop":{"entries":{"types":["goods"]},"price":"cost","currencies":[{"key":"mk","label":{"en":"MK"},"value":1}],
          "budget":[{"currency":"mk","amount":5}],"bundles":{"path":"packs","count":"n","price":"cost"}}}
        """;

    public static CancellationToken Token => TestContext.Current.CancellationToken;

    public HandlerContext Context { get; } = new();

    public UserId Owner { get; } = UserId.New();

    public Dictionary<string, string> OptionsByStep { get; } = [];

    public void Answer(string operation, Func<JsonElement, string> result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => ParseJson(result((JsonElement)call[3])));

    public Character Start(string? state = null, string stepId = "kind", string? name = "Pip")
    {
        state ??= State();
        var character = Character.Start(
            campaignId: null, Owner, RuleSystemId.From(System), "create", stepId, state, StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft(stepId, state, name, WorldFactory.CreatedAt);
        Context.Characters.AddAsync(character, Token);
        return character;
    }

    public static string State(string entries = "[]", string choices = "{}", string values = """{"might":8,"wit":8}""") =>
        $$"""{"systemId":"orchard-game","level":1,"values":{{values}},"choices":{{choices}},"entries":{{entries}}}""";

    public static string Planted(string choices = "{}") => State($$"""[{"id":"{{Tree}}"}]""", choices);

    public async Task SaveAsync(Character character, string step, string state) =>
        await new SaveCharacterDraftCommandHandler(
                Context.Characters, Context.CharacterLoader(_engine), Context.CharacterRules, Context.CharacterOptions,
                Context.CharacterRuleEngine(_engine), Context.EntryReplacementCatalog, Context.CharacterResponses,
                Context.Policy, Context.Clock)
            .Handle(new SaveCharacterDraftCommand(character.Id, step, state, "Pip"), Token);

    public async Task CompleteAsync(Character character) =>
        await new CompleteCharacterWorkflowCommandHandler(
                Context.Characters, Context.CharacterLoader(_engine), Context.CharacterRules, Context.CharacterOptions,
                Context.CharacterRuleEngine(_engine), Context.CharacterCalculator(_engine), Context.CharacterResponses,
                Context.Policy, Context.Clock)
            .Handle(new CompleteCharacterWorkflowCommand(character.Id, "en"), Token);

    public async Task<CharacterStepChangeResponse> ChangeAsync(Character character, string step, CharacterStepChanges changes) =>
        await new ChangeCharacterStepCommandHandler(
                Context.Characters, Context.CharacterLoader(_engine), Context.CharacterRules, Context.CharacterOptions,
                Context.CharacterRuleEngine(_engine), Context.EntryReplacementCatalog, Context.Policy,
                Context.Clock)
            .Handle(new ChangeCharacterStepCommand(character.Id, step, changes), Token);

    public Task<CharacterStepChangeResponse> ChooseAsync(Character character, string step, params StepChoiceChange[] choices) =>
        ChangeAsync(character, step, new CharacterStepChanges(Choices: choices));

    public async Task<CharacterWorkflowResponse> GetAsync(
        Character character, string? step = null, string? key = null, string? search = null, int offset = 0, int limit = 0,
        string locale = "en") =>
        await new GetCharacterWorkflowQueryHandler(
                Context.CharacterLoader(_engine), Context.CharacterRules, Context.CharacterOptions,
                Context.CharacterRuleEngine(_engine), Context.Policy)
            .Handle(new GetCharacterWorkflowQuery(character.Id, step, key, search, offset, limit, locale), Token);

    public async Task<CharacterWorkflowsResponse> ListAsync(Character character) =>
        await new ListCharacterWorkflowsQueryHandler(
                Context.CharacterLoader(_engine), Context.CharacterRules, Context.Policy)
            .Handle(new ListCharacterWorkflowsQuery(character.Id), Token);

    public static JsonNode DraftOf(Character character) => JsonNode.Parse(character.Draft!.State)!;
}
