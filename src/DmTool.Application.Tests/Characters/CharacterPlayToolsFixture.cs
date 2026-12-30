using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters.Commands.ChangeCharacterItems;
using DmTool.Application.Characters.Commands.ChangeCharacterPlayValues;
using DmTool.Application.Characters.Play;
using DmTool.Application.Characters.Queries.GetCharacterPlay;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

internal sealed class CharacterPlayToolsFixture
{
    public const string Apron = "orchard-game:gear:apron";
    public const string Coat = "orchard-game:gear:coat";
    public const string Shears = "orchard-game:gear:shears";
    public const string Crate = "orchard-game:tool:crate";
    public const string Dazed = "orchard-game:mood:dazed";
    public const string Ledger = "orchard-game:gear:ledger";

    private const string Pack =
        """
        {
          "values": { "guard": { "label": { "en": "Guard", "de": "Schutz" } } },
          "entries": [
            { "id": "orchard-game:gear:apron", "type": "gear", "name": { "en": "Apron" } },
            { "id": "orchard-game:gear:coat", "type": "gear", "name": { "en": "Coat" } },
            { "id": "orchard-game:gear:shears", "type": "gear", "name": { "en": "Shears" } },
            { "id": "orchard-game:tool:crate", "type": "tool", "name": { "en": "Crate" } },
            { "id": "orchard-game:mood:dazed", "type": "mood", "name": { "en": "Dazed" } }
          ],
          "sheet": { "sections": [ { "id": "main", "label": { "en": "Main" }, "fields": [
            { "id": "hits", "widget": "hit-points", "bind": "resources.hits", "label": { "en": "Hits" }, "edit": "override" },
            { "id": "guard", "widget": "number", "bind": "values.guard", "edit": "override" },
            { "id": "coins", "widget": "number", "bind": "values.coins", "label": { "en": "Coins" }, "edit": "play" },
            { "id": "spark", "widget": "toggle", "bind": "values.spark", "label": { "en": "Spark" } },
            { "id": "xp", "widget": "experience", "bind": "values.xp", "label": { "en": "Experience" } },
            { "id": "moods", "widget": "conditions", "bind": "conditions", "from": { "types": ["mood"] },
              "levels": { "orchard-game:mood:dazed": 3 } },
            { "id": "bag", "widget": "inventory", "bind": "inventory", "from": { "types": ["gear"] } },
            { "id": "diary", "widget": "notes", "bind": "notes.diary", "label": { "en": "Diary" } }
          ] } ] }
        }
        """;

    private readonly IRuleEngine _engine = Substitute.For<IRuleEngine>();

    public CharacterPlayToolsFixture()
    {
        Context.Has(PluginOf(CharacterWorkflowFixture.System, pack: Pack));
        Context.SignedIn = Owner;
        Context.SourceAccess.System = RuleSystemId.From(CharacterWorkflowFixture.System);
        Context.Compendium.Seed(CompendiumEntryFactory.Entry(
            Ledger, name: CompendiumEntryFactory.Text("Ledger"),
            sources: [new EntrySource(CompendiumEntryFactory.Book, SourceKind.Book, null)]));
        Answer(PluginOperation.DeriveStats, Derive);
        Answer(PluginOperation.DescribeRolls, Rolls);
    }

    public static CancellationToken Token => TestContext.Current.CancellationToken;

    public HandlerContext Context { get; } = new();

    public UserId Owner { get; } = UserId.New();

    // Adds a resource and a value that only a content pack names
    public bool HasPackNumbers { get; set; }

    public Character Finished(bool isCalculated = true)
    {
        var state = CharacterWorkflowFixture.State();
        var character = Character.Start(
            campaignId: null, Owner, RuleSystemId.From(CharacterWorkflowFixture.System), "create", "kind", state,
            StateVersions.Current, WorldFactory.CreatedAt);
        character.SaveDraft("kind", state, "Pip", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        if (isCalculated)
        {
            character.RecordCalculation(new CharacterCalculation(
                "1.0.0",
                WorldFactory.CreatedAt,
                Derive(JsonDocument.Parse(state).RootElement),
                new Dictionary<string, string> { ["en"] = "[]" },
                new Dictionary<ContentPackId, string>(),
                new Dictionary<CompendiumEntryId, UsedEntry>()));
        }

        Context.Characters.AddAsync(character, Token);
        return character;
    }

    public Task NameValuesAsync(string id, params (string Key, string En, string De)[] names) =>
        Context.ContentPacks.SaveAsync(NamingPack(id, names), Token);

    public static ContentPack NamingPack(string id, params (string Key, string En, string De)[] names) =>
        new(
            ContentPackId.From(id), RuleSystemId.From(CharacterWorkflowFixture.System), "1.0.0", "en", ["en", "de"],
            [new ContentSource(CompendiumEntryFactory.Book, SourceKind.Book, CompendiumEntryFactory.Text("Book"), "proprietary", null)],
            "hash", 0, WorldFactory.CreatedAt,
            values: [.. names.Select(name => new ValueLabel(name.Key, CompendiumEntryFactory.Text(name.En, name.De)))]);

    public async Task<CharacterPlayResponse> GetAsync(Character character, string locale = "en") =>
        await new GetCharacterPlayQueryHandler(
                Context.Characters, Context.CharacterLoader(_engine), Context.CharacterAccess, Context.CharacterRules,
                Context.CharacterOptions,
                Context.EntryReplacementCatalog, Context.CharacterCalculator(_engine),
                Context.CharacterRuleEngine(_engine), Context.Policy, Context.Clock)
            .Handle(new GetCharacterPlayQuery(character.Id, locale), Token);

    public async Task<CharacterItemsChangeResponse> ItemsAsync(
        Character character,
        CharacterItemAddition? add = null,
        CharacterItemEdit? change = null,
        string? remove = null,
        string locale = "en") =>
        await new ChangeCharacterItemsCommandHandler(
                Context.Characters, Context.CharacterLoader(_engine), Context.CharacterRules, Context.CharacterOptions,
                Context.EntryReplacementCatalog, Context.CharacterCalculator(_engine),
                Context.CharacterRuleEngine(_engine), Context.Policy, Context.Clock)
            .Handle(new ChangeCharacterItemsCommand(character.Id, add, change, remove, locale), Token);

    public async Task<CharacterPlayValuesChangeResponse> ValuesAsync(
        Character character, Func<ChangeCharacterPlayValuesCommand, ChangeCharacterPlayValuesCommand> fill) =>
        await new ChangeCharacterPlayValuesCommandHandler(
                Context.Characters, Context.CharacterLoader(_engine), Context.CharacterRules, Context.CharacterOptions,
                Context.EntryReplacementCatalog, Context.CharacterCalculator(_engine),
                Context.CharacterRuleEngine(_engine), Context.Policy, Context.Clock)
            .Handle(fill(new ChangeCharacterPlayValuesCommand(character.Id)), Token);

    private static JsonObject InventoryOf(JsonElement character) =>
        JsonNode.Parse(character.GetRawText())!["play"]?["inventory"]?.DeepClone().AsObject()
        ?? new JsonObject
        {
            ["apron"] = new JsonObject { ["entry"] = Apron, ["quantity"] = 1, ["equipped"] = true },
        };

    private static bool Wears(JsonObject inventory, string entry) =>
        inventory.Any(item => (string?)item.Value!["entry"] == entry && (bool?)item.Value["equipped"] == true);

    private string Derive(JsonElement character)
    {
        var inventory = InventoryOf(character);
        var guard = 10 + (Wears(inventory, Apron) ? 1 : 0) + (Wears(inventory, Coat) ? 3 : 0);
        foreach (var (_, item) in inventory)
        {
            var entry = (string?)item!["entry"];
            if (entry is Apron or Coat)
            {
                item["equipped"] ??= false;
                item["slot"] = "body";
            }
            else if (entry == Shears)
            {
                item["equipped"] ??= false;
            }
        }

        var values = new JsonObject { ["guard"] = guard };
        var resources = new JsonObject { ["hits"] = new JsonObject { ["max"] = 12 } };
        if (HasPackNumbers)
        {
            var warmth = Wears(inventory, Coat) ? 2 : 1;
            values["warmth"] = warmth;
            resources["sparks"] = new JsonObject { ["max"] = warmth };
        }

        return new JsonObject
        {
            ["values"] = values,
            ["resources"] = resources,
            ["inventory"] = inventory,
        }.ToJsonString();
    }

    private static string Rolls(JsonElement request) =>
        Wears(InventoryOf(request.GetProperty("character")), Shears)
            ? $$"""
              [{"id":"snip","type":"attack","entry":"{{Shears}}","label":"Shears","text":"1d20+2"},
               {"id":"snip-damage","type":"damage","entry":"{{Shears}}","text":"1d4","damageType":"cut"}]
              """
            : "[]";

    private void Answer(string operation, Func<JsonElement, string> result) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), operation, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call => ParseJson(result((JsonElement)call[3])));
}
