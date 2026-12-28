using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class CharacterShopApiTests(SharedApi factory) : IAsyncLifetime
{
    private const string Rope = "drift-caravan:gear:rope";
    private const string Pellets = "drift-caravan:gear:sling-pellets";
    private const string Whistle = "drift-caravan:gear:whistle";
    private const string BookSaddle = "drift-caravan:gear:ivory-saddle";

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("drift-caravan");

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task APurchaseThatFitsIsPaidAndPacked()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);

        Assert.Null(await FinishAsync(player, id, await ShoppedAsync(player, id, Buy(Rope, 2), Buy(Pellets, 40, 20))));

        var stats = await StatsAsync(player, id);
        Assert.Equal(125, stats["values"]!["coins"]!.GetValue<int>());
        Assert.Equal(2, stats["values"]!["knots"]!.GetValue<int>());
        Assert.Equal(2, stats["inventory"]!["rope"]!["quantity"]!.GetValue<int>());
        Assert.Equal(40, stats["inventory"]!["sling-pellets"]!["quantity"]!.GetValue<int>());
    }

    [Fact]
    public async Task MorePurchasesThanMoneyAreRefused()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);

        Assert.Equal(
            "The purchases cost more than the money of the character, remove some of them.",
            await FinishAsync(player, id, await ShoppedAsync(player, id, Buy(Rope, 66))));
    }

    [Theory]
    [InlineData(Whistle, 1, null, "Whistle")]
    [InlineData(Pellets, 15, 10, "Sling pellets")]
    [InlineData(Pellets, 10, null, "Sling pellets")]
    public async Task WhatTheShopDoesNotSellIsRefused(string entry, int quantity, int? bundle, string name)
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);

        Assert.Equal(
            $"'{name}' is not sold like this in the shop, remove the purchase.",
            await FinishAsync(player, id, await ShoppedAsync(player, id, Buy(entry, quantity, bundle))));
    }

    [Fact]
    public async Task AnEntryOfALockedBookIsNotBought()
    {
        await factory.ImportBookAsync("drift-caravan", "drift-ledger", new
        {
            id = BookSaddle,
            type = "gear",
            schemaVersion = 1,
            name = new { en = "Ivory saddle", de = "Beinsattel" },
            sources = new[] { new { source = "drift-ledger" } },
            data = new { cost = new { amount = 1, currency = "mk" } },
        });
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);
        var state = await ShoppedAsync(player, id, Buy(BookSaddle, 1));

        var saved = await player.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
            }
            """,
            new { draft = new { id, stepId = "gear", state = state.ToJsonString(), name = "Mira" } });

        Assert.Contains(
            "Ivory saddle",
            saved.GetProperty("data").GetProperty("saveCharacterDraft").GetProperty("errors")[0].GetProperty("message").GetString(),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task AFinishedCharacterKeepsItsPurchasesInAWorkflowWithoutAShop()
    {
        using var player = factory.CreateClientFor(Guid.NewGuid().ToString());
        var id = await StartAsync(player);
        Assert.Null(await FinishAsync(player, id, await ShoppedAsync(player, id, Buy(Pellets, 40, 20))));
        await player.GraphQLAsync(
            """
            mutation($id: ID!) {
              startCharacterWorkflow(input: { id: $id, workflowId: "level-up" }) { errors { ... on Error { message } } }
            }
            """,
            new { id });
        var state = await DraftAsync(player, id);
        state["entries"]!.AsArray().Add(Buy(Rope, 1));

        Assert.Equal(
            "Purchases change only where there is a shop, keep them as they were.",
            await FinishAsync(player, id, state));

        state["entries"]!.AsArray().RemoveAt(state["entries"]!.AsArray().Count - 1);

        Assert.Null(await FinishAsync(player, id, state));
        var kept = (await StatsAsync(player, id))["inventory"]!["sling-pellets"]!;
        Assert.Equal(40, kept["quantity"]!.GetValue<int>());
    }

    private static JsonObject Buy(string entry, int quantity, int? bundle = null)
    {
        var purchase = new JsonObject { ["id"] = entry, ["as"] = "purchased", ["quantity"] = quantity };
        if (bundle is not null)
        {
            purchase["bundle"] = bundle.Value;
        }

        return purchase;
    }

    // A drover from a dune camp who takes money twice, 130 marks
    private static async Task<JsonNode> ShoppedAsync(HttpClient client, string id, params JsonObject[] purchases)
    {
        var state = await DraftAsync(client, id);
        state["choices"] = JsonNode.Parse(
            """
            {"drift-caravan:role:drover#craft":{"entries":["drift-caravan:tool:chisel"]},
             "drift-caravan:role:drover#kit":{"options":["coins"]},"drift-caravan:home:dune#kit":{"options":["coins"]}}
            """);
        state["entries"] = new JsonArray(
        [
            new JsonObject { ["id"] = "drift-caravan:role:drover" },
            new JsonObject { ["id"] = "drift-caravan:home:dune" },
            .. purchases,
        ]);
        return state;
    }

    private static async Task<string> StartAsync(HttpClient client)
    {
        var started = await client.GraphQLAsync(
            """mutation { startOwnCharacter(input: { ruleSystemId: "drift-caravan" }) { character { id } } }""");

        return started.GetProperty("data").GetProperty("startOwnCharacter").GetProperty("character").GetProperty("id")
            .GetString()!;
    }

    private static async Task<JsonNode> DraftAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync("query($id: ID!) { character(id: $id) { draft { state } } }", new { id });

        return JsonNode.Parse(
            result.GetProperty("data").GetProperty("character").GetProperty("draft").GetProperty("state").GetString()!)!;
    }

    private static async Task<JsonNode> StatsAsync(HttpClient client, string id)
    {
        var result = await client.GraphQLAsync(
            "query($id: ID!) { character(id: $id) { calculation { stats } } }", new { id });

        return JsonNode.Parse(
            result.GetProperty("data").GetProperty("character").GetProperty("calculation").GetProperty("stats").GetString()!)!;
    }

    private static async Task<string?> FinishAsync(HttpClient client, string id, JsonNode state)
    {
        var result = await client.GraphQLAsync(
            """
            mutation($draft: SaveCharacterDraftInput!, $complete: CompleteCharacterWorkflowInput!) {
              saveCharacterDraft(input: $draft) { errors { ... on Error { message } } }
              completeCharacterWorkflow(input: $complete) { errors { ... on Error { message } } }
            }
            """,
            new
            {
                draft = new { id, stepId = "review", state = state.ToJsonString(), name = "Mira" },
                complete = new { id, locale = "en" },
            });
        var data = result.GetProperty("data");
        Assert.Equal(JsonValueKind.Null, data.GetProperty("saveCharacterDraft").GetProperty("errors").ValueKind);
        var errors = data.GetProperty("completeCharacterWorkflow").GetProperty("errors");

        return errors.ValueKind == JsonValueKind.Null
            ? null
            : Assert.Single(errors.EnumerateArray()).GetProperty("message").GetString();
    }
}
