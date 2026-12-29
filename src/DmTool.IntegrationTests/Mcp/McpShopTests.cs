using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpShopTests(SharedApi factory) : IAsyncLifetime
{
    private const string Rope = "drift-caravan:gear:rope";
    private const string Pellets = "drift-caravan:gear:sling-pellets";

    private readonly HttpClient _player = factory.CreateClientFor(Guid.NewGuid().ToString(), "Mira");

    public async ValueTask InitializeAsync() => await factory.InstallFixturePluginAsync("drift-caravan");

    public ValueTask DisposeAsync()
    {
        _player.Dispose();
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task BuysInTheShopOfAStepAndCarriesWhatWasBought()
    {
        var id = await _player.CreateCharacterAsync("drift-caravan");
        await _player.ChangeStepAsync(id, "app.name", new { name = "Mira" });
        await _player.ChangeStepAsync(id, "role", new
        {
            entries = new[] { new { id = "drift-caravan:role:drover" } },
            choices = new[] { new { key = "drift-caravan:role:drover#craft", entries = new[] { "drift-caravan:tool:chisel" } } },
        });
        await _player.ChangeStepAsync(id, "home", new { entries = new[] { new { id = "drift-caravan:home:dune" } } });
        await _player.ChangeStepAsync(id, "gear", new
        {
            choices = new[]
            {
                new { key = "drift-caravan:role:drover#kit", options = new[] { "coins" } },
                new { key = "drift-caravan:home:dune#kit", options = new[] { "coins" } },
            },
        });

        var bought = await _player.ChangeStepAsync(id, "gear", new
        {
            purchases = new object[] { new { entryId = Rope, quantity = 2 }, new { entryId = Pellets, quantity = 40, bundle = 20 } },
        });
        var shop = (await _player.StepAsync(id, "gear", search: "rope")).GetProperty("step").GetProperty("shop");

        Assert.Equal(["Bought 2 x Rope", "Bought 40 x Sling pellets"], bought.GetProperty("changed").Strings());
        Assert.Equal(1300, shop.GetProperty("budget").GetInt32());
        Assert.Equal(48, shop.GetProperty("spent").GetInt32());

        await _player.ToolAsync("complete_character_workflow", new { characterId = id });
        var items = (await _player.ToolAsync("get_character_play", new { characterId = id })).GetProperty("items")
            .EnumerateArray()
            .ToDictionary(item => item.GetProperty("entryId").GetString()!, item => item.GetProperty("quantity").GetInt32());

        Assert.Equal(2, items[Rope]);
        Assert.Equal(40, items[Pellets]);
    }
}
