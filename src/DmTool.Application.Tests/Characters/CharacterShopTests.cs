using System.Numerics;
using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterShopTests
{
    private static readonly JsonElement Fixture = JsonDocument.Parse(File.ReadAllText(
        Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/shop-cases.json"))).RootElement;

    private static readonly JsonElement[] Cases = [.. Fixture.GetProperty("cases").EnumerateArray()];

    public static TheoryData<string> Names => [.. Cases.Select(shopCase => shopCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void CountsTheSharedCasesLikeTheClient(string name)
    {
        var shopCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var shop = ShopWith(shopCase.GetProperty("budget"));
        var expected = shopCase.GetProperty("expected");
        var purchases = CharacterShop.PurchasesOf(
            JsonSerializer.SerializeToElement(new { entries = shopCase.GetProperty("purchases") }));

        var worths = purchases.Select(purchase => shop.WorthOf(purchase, Find(purchase))).ToList();

        Assert.Equal(
            expected.GetProperty("worths").EnumerateArray()
                .Select(worth => worth.ValueKind == JsonValueKind.Null ? (BigInteger?)null : worth.GetInt64()),
            worths);
        Assert.Equal(expected.GetProperty("budget").GetInt64(), shop.Budget);
        Assert.Equal(
            expected.GetProperty("spent").GetInt64(),
            worths.Aggregate(BigInteger.Zero, (total, worth) => total + (worth ?? 0)));
    }

    [Theory]
    [InlineData("""{ "id": "test-system:goods:lantern", "quantity": 1e400 }""")]
    [InlineData("""{ "id": "test-system:goods:lantern", "quantity": 9007199254740993 }""")]
    [InlineData("""{ "id": "test-system:goods:lantern", "bundle": 1e400 }""")]
    public void SellsNoCountThatIsNotExact(string purchase)
    {
        var sent = JsonDocument.Parse(purchase).RootElement;

        Assert.Null(ShopWith(JsonSerializer.SerializeToElement(Array.Empty<object>())).WorthOf(sent, Find(sent)));
    }

    private static CharacterShop ShopWith(JsonElement budget)
    {
        var shop = JsonObject.Create(Fixture.GetProperty("shop"))!;
        shop["budget"] = JsonNode.Parse(budget.GetRawText());
        return new CharacterShop(JsonSerializer.SerializeToElement(shop));
    }

    private static JsonElement? Find(JsonElement purchase) =>
        Fixture.GetProperty("entries").EnumerateArray()
            .Where(entry => entry.GetProperty("id").GetString() == purchase.GetProperty("id").GetString())
            .Select(entry => (JsonElement?)entry)
            .SingleOrDefault();
}
