using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Testing;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    private const string Ring = "dnd-2024:item:ring";
    private const string Key = "dnd-2024:item:key";
    private const string Rope = "dnd-2024:item:rope";
    private const string NoPlace = "All your bonds are taken.";
    private const string OnlyOne = "You cannot bond with two of the same thing.";
    private const string NeedsRing = "Needs a bond to the ring.";
    private const string NotCalculated =
        "A state of an item cannot be switched on while the values of this character cannot be calculated.";

    [Fact]
    public async Task AnOfferedStateIsSwitchedOn()
    {
        var character = Bonding(("ring", Ring, false));

        var changed = await PatchAsync(character, Switch("ring", true));

        Assert.True(IsBonded(changed.Play!, "ring"));
    }

    [Theory]
    [InlineData("""{"inventory":{"ring":{"states":{"charged":true}}}}""", "The character sheet has no item state 'charged'.")]
    [InlineData("""{"inventory":{"rope":{"states":{"bonded":true}}}}""", "This item does not offer the state 'bonded'.")]
    [InlineData("""{"inventory":{"key":{"states":{"bonded":true}}}}""", NeedsRing)]
    public async Task AStateThatIsNotOpenCannotBeSwitchedOn(string patch, string message)
    {
        var character = Bonding(("ring", Ring, false), ("key", Key, false), ("rope", Rope, false));

        await RefusedAsync(character, patch, message);
    }

    [Fact]
    public async Task OnlyOneItemOfAnEntryHasASingleStateAlsoWithAnotherNote()
    {
        var character = Bonding(("ring", Ring, true), ("other", Ring, false));
        await PatchAsync(character, """{"inventory":{"other":{"note":"The other one"}}}""");

        await RefusedAsync(character, Switch("other", true), OnlyOne);
    }

    [Fact]
    public async Task NoMoreItemsHaveAStateThanThereArePlaces()
    {
        var character = Bonding(("ring", Ring, true), ("lamp", "dnd-2024:item:lamp", false), ("horn", "dnd-2024:item:horn", false));

        await PatchAsync(character, Switch("lamp", true));
        await RefusedAsync(character, Switch("horn", true), NoPlace);
    }

    [Fact]
    public async Task AnItemThatNoLongerOffersTheStateTakesNoPlace()
    {
        var character = Bonding(("ring", Ring, true), ("rope", Rope, true), ("lamp", "dnd-2024:item:lamp", false));

        var changed = await PatchAsync(character, Switch("lamp", true));

        Assert.True(IsBonded(changed.Play!, "lamp"));
    }

    [Fact]
    public async Task AnOverrideOfTheMaximumGivesAnotherPlace()
    {
        var character = Bonding(("ring", Ring, true), ("lamp", "dnd-2024:item:lamp", true), ("horn", "dnd-2024:item:horn", false));
        await RefusedAsync(character, Switch("horn", true), NoPlace);

        var changed = await PatchAsync(
            character, """{"overrides":{"bonds.max":3},"inventory":{"horn":{"states":{"bonded":true}}}}""");

        Assert.True(IsBonded(changed.Play!, "horn"));
    }

    [Theory]
    [InlineData("""{"inventory":{"ring":{"states":{"bonded":false}}}}""")]
    [InlineData("""{"inventory":{"ring":{"states":{"bonded":null}}}}""")]
    [InlineData("""{"inventory":{"ring":null}}""")]
    [InlineData("""{"inventory":{"ring":{"quantity":3}}}""")]
    [InlineData("""{"inventory":{"ring":{"equipped":true}}}""")]
    public async Task WhileMoreItemsHaveAStateThanThereArePlacesEverythingElsePasses(string patch)
    {
        var character = Bonding(("ring", Ring, true), ("lamp", "dnd-2024:item:lamp", true));
        await PatchAsync(character, """{"overrides":{"bonds.max":1}}""");

        await PatchAsync(character, patch);
    }

    [Fact]
    public async Task AnItemWhoseIdMovedKeepsItsState()
    {
        var character = Bonding(("ring", Ring, true), ("lamp", "dnd-2024:item:lamp", true));
        await PatchAsync(character, """{"overrides":{"bonds.max":1}}""");

        await PatchAsync(
            character,
            "{\"inventory\":{\"ring\":null,\"ring-1\":{\"entry\":\"" + Ring + "\",\"quantity\":1,\"states\":{\"bonded\":true}}}}");
    }

    [Fact]
    public async Task SwappingOneStateForAnotherIsRefusedAboveTheLimit()
    {
        var character = Bonding(("ring", Ring, true), ("lamp", "dnd-2024:item:lamp", true), ("horn", "dnd-2024:item:horn", false));
        await PatchAsync(character, """{"overrides":{"bonds.max":1}}""");

        await RefusedAsync(
            character,
            """{"inventory":{"ring":{"states":{"bonded":false}},"horn":{"states":{"bonded":true}}}}""",
            NoPlace);
    }

    [Fact]
    public async Task AnItemThatUnlocksAnotherCanBeSwitchedOnTogetherWithIt()
    {
        var character = Bonding(("ring", Ring, false), ("key", Key, false));

        var changed = await PatchAsync(
            character, """{"inventory":{"ring":{"states":{"bonded":true}},"key":{"states":{"bonded":true}}}}""");

        Assert.True(IsBonded(changed.Play!, "key"));
    }

    [Fact]
    public async Task AFrozenCharacterSwitchesNoState()
    {
        // The background of this character is from a book
        var stored = Bonding(("ring", Ring, false));
        var character = Finished(Surveyor, stored.Calculation);
        character.ChangePlay(stored.Play!, WorldFactory.CreatedAt);
        _context.SourceAccess.UnlockedBooks.Clear();

        await RefusedAsync(
            character,
            Switch("ring", true),
            "Equipment and overridden values cannot change while an option of this character is not available or its migration is open.");
    }

    [Theory]
    [InlineData(2, true, false)]
    [InlineData(0, false, false)]
    [InlineData(2, false, true)]
    public async Task AFrozenCharacterGetsARemovedItemBackWithItsState(int places, bool isLocked, bool isOutdated)
    {
        var item = isLocked ? ("key", Key, true) : ("ring", Ring, true);
        var stored = Bonding(item);
        var calculation = Calculation(BondStats(Inventory([item]), places));
        var character = Finished(Surveyor, isOutdated ? calculation.AsOutdated() : calculation);
        character.ChangePlay(stored.Play!, WorldFactory.CreatedAt);
        _context.SourceAccess.UnlockedBooks.Clear();
        await PatchAsync(character, "{\"inventory\":{\"" + item.Item1 + "\":null}}");

        var changed = await PatchAsync(character, Play(Inventory([item])));

        Assert.True(IsBonded(changed.Play!, item.Item1));
    }

    [Fact]
    public async Task NoStateIsSwitchedOnWhileTheCalculationFails()
    {
        var character = Bonding(("ring", Ring, false), ("lamp", "dnd-2024:item:lamp", true));
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DeriveStats, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(new RuleEngineException(
                RuleEngineFailure.ScriptError, new RulePluginScript("dnd-2024", "1.1.0", "1.0", ""), "deriveStats", "broken"));

        await RefusedAsync(character, Switch("ring", true), NotCalculated);
        await PatchAsync(character, Switch("lamp", false));
    }

    [Fact]
    public async Task AStateOfTheStartingEquipmentIsCheckedLikeAnyOther()
    {
        _context.Has(Plugin("1.1.0", pack: ItemStatePack));
        var items = new[] { ("ring", Ring, false), ("key", Key, false) };
        AnswerBonds(Inventory(items));
        var character = Finished(calculation: Calculation(BondStats(Inventory(items), places: 2)));

        await RefusedAsync(character, Play(Inventory([("ring", Ring, false), ("key", Key, true)])), NeedsRing);
    }

    private const string ItemStatePack =
        $$$"""
        {
          "entries": [
            { "id": "dnd-2024:class:fighter", "type": "class", "name": { "en": "Fighter" } },
            { "id": "{{{Ring}}}", "type": "item", "name": { "en": "Ring" } },
            { "id": "{{{Key}}}", "type": "item", "name": { "en": "Key" } },
            { "id": "{{{Rope}}}", "type": "item", "name": { "en": "Rope" } },
            { "id": "dnd-2024:item:lamp", "type": "item", "name": { "en": "Lamp" } },
            { "id": "dnd-2024:item:horn", "type": "item", "name": { "en": "Horn" } }
          ],
          "sheet": { "sections": [ { "id": "gear", "fields": [ {
            "id": "gear", "widget": "inventory", "bind": "inventory",
            "itemState": {
              "id": "bonded", "label": { "en": "Bonded" }, "title": { "en": "Bonds" },
              "limit": { "resource": "bonds", "reason": { "en": "{{{NoPlace}}}" } },
              "single": { "en": "{{{OnlyOne}}}" }
            }
          } ] } ] }
        }
        """;

    // A finished character with two places, whose plugin offers the state on every item but the rope
    private Character Bonding(params (string Id, string Entry, bool IsOn)[] items)
    {
        _context.Has(Plugin("1.1.0", pack: ItemStatePack));
        var inventory = Inventory(items);
        AnswerBonds(inventory);
        var character = Finished(calculation: Calculation(BondStats(inventory, places: 2)));
        character.ChangePlay(Play(inventory), WorldFactory.CreatedAt);
        return character;
    }

    private static JsonObject Inventory(IEnumerable<(string Id, string Entry, bool IsOn)> items) =>
        new(items.Select(item => KeyValuePair.Create<string, JsonNode?>(
            item.Id,
            new JsonObject
            {
                ["entry"] = item.Entry,
                ["quantity"] = 1,
                ["states"] = new JsonObject { ["bonded"] = item.IsOn },
            })));

    private static string Play(JsonObject inventory) =>
        new JsonObject { ["inventory"] = inventory.DeepClone() }.ToJsonString();

    // Stands in for the plugin: the key is locked until the ring is bonded
    private static string BondStats(JsonObject inventory, int places)
    {
        var calculated = inventory.DeepClone().AsObject();
        var hasRing = calculated.Any(item =>
            item.Value!["entry"]!.GetValue<string>() == Ring && item.Value["states"]?["bonded"]?.GetValue<bool>() == true);
        foreach (var (_, item) in calculated)
        {
            var entry = item!["entry"]!.GetValue<string>();
            if (entry == Rope)
            {
                item.AsObject().Remove("states");
                continue;
            }

            item["states"] ??= new JsonObject { ["bonded"] = false };
            if (entry == Key && !hasRing)
            {
                item["stateLocks"] = new JsonObject { ["bonded"] = new JsonObject { ["en"] = NeedsRing } };
            }
        }

        return new JsonObject
        {
            ["values"] = new JsonObject(),
            ["resources"] = new JsonObject { ["bonds"] = new JsonObject { ["max"] = places } },
            ["inventory"] = calculated,
        }.ToJsonString();
    }

    private void AnswerBonds(JsonObject start) =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DeriveStats, Arg.Any<JsonElement>(),
                Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                var play = JsonNode.Parse(call.ArgAt<JsonElement>(3).GetRawText())!["play"];
                return ParseJson(BondStats(
                    play?["inventory"] as JsonObject ?? start,
                    play?["overrides"]?["bonds.max"]?.GetValue<int>() ?? 2));
            });

    private static string Switch(string item, bool isOn) =>
        Play(new JsonObject { [item] = new JsonObject { ["states"] = new JsonObject { ["bonded"] = isOn } } });

    private static bool IsBonded(string play, string item) =>
        JsonNode.Parse(play)!["inventory"]![item]!["states"]!["bonded"]!.GetValue<bool>();

    private async Task RefusedAsync(Character character, string patch, string message)
    {
        var before = character.Play;

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, patch));

        Assert.Equal(message, refused.Message);
        // The fake repository hands out the stored object, so the refused change is taken back by hand
        character.ChangePlay(before ?? "{}", WorldFactory.CreatedAt);
    }
}
