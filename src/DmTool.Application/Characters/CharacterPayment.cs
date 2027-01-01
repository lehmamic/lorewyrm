namespace DmTool.Application.Characters;

internal abstract record CharacterPayment
{
    // Coins are the new amounts of the currencies that change
    public sealed record Paid(IReadOnlyDictionary<string, decimal> Coins) : CharacterPayment;

    // In the smallest unit
    public sealed record Missing(decimal Amount) : CharacterPayment;

    // The server side of payment in crafting.ts of the plugin API, both run fixtures/payment-cases.json
    public static CharacterPayment? Of(
        IReadOnlyList<PluginCurrency> currencies, Func<string, decimal> valueOf, long amount, string currency)
    {
        if (currencies.FirstOrDefault(coin => coin.Key == currency) is not { } priced)
        {
            return null;
        }

        decimal Held(string key) => Math.Max(0, valueOf(key));

        var worth = (decimal)amount * priced.Value;
        var held = Held(currency);
        if (held >= amount)
        {
            return new Paid(amount > 0
                ? new Dictionary<string, decimal>(StringComparer.Ordinal) { [currency] = held - amount }
                : new Dictionary<string, decimal>(StringComparer.Ordinal));
        }

        var total = currencies.Sum(coin => Held(coin.Key) * coin.Value);
        if (total < worth)
        {
            return new Missing(worth - total);
        }

        var left = CoinsFor(currencies, Held, total - worth);
        return new Paid(currencies
            .Where(coin => left.GetValueOrDefault(coin.Key) != Held(coin.Key))
            .ToDictionary(coin => coin.Key, coin => left.GetValueOrDefault(coin.Key), StringComparer.Ordinal));
    }

    // Twin of coinsFor in shop.ts: keeps the largest coins the purse has and gives the rest as change
    private static Dictionary<string, decimal> CoinsFor(
        IReadOnlyList<PluginCurrency> currencies, Func<string, decimal> held, decimal worth)
    {
        var rest = Math.Max(0, worth);
        var kept = currencies.OrderByDescending(coin => coin.Value).Select(coin =>
        {
            var amount = Math.Min(held(coin.Key), Math.Floor(rest / coin.Value));
            rest -= amount * coin.Value;
            return (coin.Key, coin.Value, Amount: amount);
        }).ToList();
        var coins = new Dictionary<string, decimal>(StringComparer.Ordinal);
        foreach (var (key, value, amount) in kept)
        {
            var change = Math.Floor(rest / value);
            rest -= change * value;
            if (amount + change > 0)
            {
                coins[key] = amount + change;
            }
        }

        return coins;
    }
}
