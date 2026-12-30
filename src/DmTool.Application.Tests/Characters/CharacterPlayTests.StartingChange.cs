using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.Characters;
using DmTool.Testing;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    private const string Fighter = "dnd-2024:class:fighter";
    private const string OwnRobe =
        """{"entry":"dnd-2024:item:robe","quantity":1,"equipped":true,"note":"patched"}""";

    [Fact]
    public async Task AFinishedWorkflowAddsWhatItBringsToAStoredInventory()
    {
        CarryTheChosenItems();
        var character = Finished();
        await PatchAsync(character, """{"inventory":{"own-1":{"name":"Old map","quantity":1}},"inventoryOrder":["own-1"],"notes":"Hi"}""");

        await ChangeAsync(character, State(1, Fighter, Robe));

        AssertJson(
            """
            {"inventory":{"own-1":{"name":"Old map","quantity":1},"item-robe-1":{"entry":"dnd-2024:item:robe","quantity":1}},
             "inventoryOrder":["own-1"],"notes":"Hi"}
            """,
            character.Play!);
        Assert.Contains("item-robe-1", character.Calculation!.Stats, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AFinishedWorkflowTakesWhatItGivesBackOutOfAStoredInventory()
    {
        CarryTheChosenItems();
        var character = Finished(Robe);
        await PatchAsync(character, $$$$"""{"inventory":{"robe":{{{{OwnRobe}}}},"own-1":{"name":"Old map","quantity":1}}}""");

        await ChangeAsync(character, State(1, Fighter));

        AssertJson("""{"inventory":{"own-1":{"name":"Old map","quantity":1}}}""", character.Play!);
        Assert.DoesNotContain("robe", character.Calculation!.Stats, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AWorkflowThatChangesNoItemLeavesAStoredInventoryAsItIs()
    {
        CarryTheChosenItems();
        var character = Finished(Robe);
        await PatchAsync(character, $$$$"""{"inventory":{"second":{{{{OwnRobe}}}}}}""");

        await ChangeAsync(character, State(1, Robe, Fighter));

        AssertJson($$$$"""{"inventory":{"second":{{{{OwnRobe}}}}}}""", character.Play!);
    }

    [Fact]
    public async Task WithoutAStoredInventoryAWorkflowStoresNone()
    {
        CarryTheChosenItems();
        var character = Finished();
        await PatchAsync(character, """{"notes":"Hi"}""");

        await ChangeAsync(character, State(1, Fighter, Robe));

        AssertJson("""{"notes":"Hi"}""", character.Play!);
        Assert.Contains(Robe, character.Calculation!.Stats, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task WhatAnUnavailableChoiceBroughtLeavesWithItsReplacement(bool isRetired)
    {
        CarryTheChosenItems();
        var character = Finished(Surveyor);
        await PatchAsync(character, """{"inventory":{"chart":{"name":"Marsh chart","quantity":1},"own-1":{"name":"Old map","quantity":1}}}""");
        if (isRetired)
        {
            var entry = CompendiumEntryFactory.Entry(Surveyor, name: CompendiumEntryFactory.Text("Surveyor"));
            _context.Compendium.Seed(entry.WithRetired(entry.MainLayer.PackId, WorldFactory.CreatedAt));
        }
        else
        {
            _context.SourceAccess.UnlockedBooks.Clear();
        }

        await ChangeAsync(character, State(1, Fighter, Robe));

        AssertJson(
            """
            {"inventory":{"own-1":{"name":"Old map","quantity":1},"item-robe-1":{"entry":"dnd-2024:item:robe","quantity":1}}}
            """,
            character.Play!);
    }

    [Fact]
    public async Task AWorkflowIsFinishedWithoutAChangeWhenTheRulesFail()
    {
        CarryTheChosenItems();
        var character = Finished();
        await PatchAsync(character, """{"inventory":{"own-1":{"name":"Old map","quantity":1}}}""");
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DeriveStats,
                Arg.Any<JsonElement>(), Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(Broken());

        await ChangeAsync(character, State(1, Fighter, Robe));

        Assert.Null(character.Draft);
        AssertJson("""{"inventory":{"own-1":{"name":"Old map","quantity":1}}}""", character.Play!);
    }

    private async Task ChangeAsync(Character character, string state)
    {
        await StartAsync(character, "change");
        await SaveAsync(character, state);
        await CompleteAsync(character);
    }

    // Like a real plugin: a stored inventory wins, without one the choices give the start, and a choice it cannot read aborts
    private void CarryTheChosenItems() =>
        _engine.InvokeAsync(
                Arg.Any<RulePluginScript>(), Arg.Any<IRuleEntrySource>(), PluginOperation.DeriveStats,
                Arg.Any<JsonElement>(), Arg.Any<int>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                var character = (JsonElement)call[3];
                if (character.TryGetProperty("play", out var play) && play.TryGetProperty("inventory", out var stored))
                {
                    return ParseJson($$"""{"values":{},"inventory":{{stored.GetRawText()}}}""");
                }

                var start = new JsonObject();
                foreach (var id in character.GetProperty("entries").EnumerateArray().Select(entry => entry.GetProperty("id").GetString()!))
                {
                    if (id == Robe)
                    {
                        start["robe"] = new JsonObject { ["entry"] = Robe, ["quantity"] = 1 };
                    }
                    else if (id == Surveyor)
                    {
                        start["chart"] = ((IRuleEntrySource)call[1]).Find(id) is null
                            ? throw Broken()
                            : new JsonObject { ["name"] = "Marsh chart", ["quantity"] = 1 };
                    }
                }

                return ParseJson(new JsonObject { ["values"] = new JsonObject(), ["inventory"] = start }.ToJsonString());
            });

    private static RuleEngineException Broken() =>
        new(RuleEngineFailure.ScriptError, new RulePluginScript("dnd-2024", "1.1.0", "1.0", ""), PluginOperation.DeriveStats, "broken");
}
