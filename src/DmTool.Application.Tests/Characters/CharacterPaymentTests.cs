using System.Text.Json;
using DmTool.Application.Characters;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterPaymentTests
{
    private static readonly JsonElement Fixture = JsonDocument.Parse(File.ReadAllText(
        Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/payment-cases.json"))).RootElement;

    private static readonly PluginCurrency[] Currencies =
    [
        .. Fixture.GetProperty("currencies").EnumerateArray()
            .Select(coin => new PluginCurrency(coin.GetProperty("key").GetString()!, coin.GetProperty("value").GetInt64())),
    ];

    private static readonly JsonElement[] Cases = [.. Fixture.GetProperty("cases").EnumerateArray()];

    public static TheoryData<string> Names => [.. Cases.Select(payment => payment.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void PaysTheSharedCasesLikeTheClient(string name)
    {
        var payment = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var held = payment.GetProperty("held");
        var price = payment.GetProperty("price");

        var paid = CharacterPayment.Of(
            Currencies,
            key => held.TryGetProperty(key, out var amount) ? amount.GetDecimal() : 0,
            price.GetProperty("amount").GetInt64(),
            price.GetProperty("currency").GetString()!);

        Assert.Equal(Expected(payment.GetProperty("expected")), Shown(paid));
    }

    private static string Expected(JsonElement expected) =>
        expected.ValueKind == JsonValueKind.Null ? "null"
        : expected.GetProperty("kind").GetString() == "missing" ? $"missing {expected.GetProperty("missing").GetDecimal()}"
        : Coins(expected.GetProperty("coins").EnumerateObject().Select(coin => (coin.Name, coin.Value.GetDecimal())));

    private static string Shown(CharacterPayment? payment) =>
        payment switch
        {
            null => "null",
            CharacterPayment.Missing missing => $"missing {missing.Amount}",
            CharacterPayment.Paid paid => Coins(paid.Coins.Select(coin => (coin.Key, coin.Value))),
            _ => throw new InvalidOperationException(),
        };

    private static string Coins(IEnumerable<(string Key, decimal Amount)> coins) =>
        string.Join(", ", coins.OrderBy(coin => coin.Key, StringComparer.Ordinal).Select(coin => $"{coin.Key} {coin.Amount}"));
}
