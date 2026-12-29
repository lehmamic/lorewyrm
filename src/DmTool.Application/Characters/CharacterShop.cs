using System.Numerics;
using System.Text.Json;

namespace DmTool.Application.Characters;

// The server side of shop.ts of the plugin API, both run fixtures/shop-cases.json
internal sealed class CharacterShop
{
    public const string PurchasedRole = "purchased";

    private const double LargestExact = 9007199254740991;
    private const double Tolerance = 1e-6;

    private readonly JsonElement _shop;
    private readonly PluginEntryFilter _filter;
    private readonly Dictionary<string, long> _currencies = new(StringComparer.Ordinal);

    public CharacterShop(JsonElement shop)
    {
        _shop = shop;
        _filter = PluginEntryFilter.Parse(shop.GetProperty("entries"));
        foreach (var currency in shop.GetProperty("currencies").EnumerateArray())
        {
            _currencies.TryAdd(currency.GetProperty("key").GetString()!, currency.GetProperty("value").GetInt64());
        }

        foreach (var coins in shop.GetProperty("budget").EnumerateArray())
        {
            Budget += (BigInteger)coins.GetProperty("amount").GetInt64()
                      * _currencies.GetValueOrDefault(coins.GetProperty("currency").GetString()!);
        }
    }

    public BigInteger Budget { get; }

    public IReadOnlyDictionary<string, long> Currencies => _currencies;

    public static IReadOnlyList<JsonElement> PurchasesOf(JsonElement character) =>
    [
        .. character.GetProperty("entries").EnumerateArray()
            .Where(entry => entry.TryGetProperty("as", out var role) && role.GetString() == PurchasedRole),
    ];

    // Null means that the purchase is not sold
    public BigInteger? WorthOf(JsonElement purchase, JsonElement? entry)
    {
        var bundle = NumberOf(purchase, "bundle", null);
        var quantity = NumberOf(purchase, "quantity", 1);
        if (entry is not { } found
            || quantity is not { } pieces
            || !IsCount(pieces)
            || !OffersOf(found).TryGetValue(bundle ?? 0, out var price)
            || pieces % (bundle ?? 1) != 0)
        {
            return null;
        }

        return price * new BigInteger(pieces / (bundle ?? 1));
    }

    // Keyed by the size of the bundle, 0 is the own price of the entry
    public IReadOnlyDictionary<double, long> OffersOf(JsonElement entry)
    {
        var offers = new Dictionary<double, long>();
        var tags = entry.TryGetProperty("tags", out var listed)
            ? listed.EnumerateArray().Select(tag => tag.GetString()!).ToList()
            : [];
        if (!_filter.Matches(entry.GetProperty("id").GetString()!, entry.GetProperty("type").GetString()!, tags)
            || !entry.TryGetProperty("data", out var data))
        {
            return offers;
        }

        if (WorthOfPrice(ValueAt(data, _shop.GetProperty("price").GetString()!)) is { } own)
        {
            offers[0] = own;
        }

        if (_shop.TryGetProperty("bundles", out var bundles)
            && ValueAt(data, bundles.GetProperty("path").GetString()!) is { ValueKind: JsonValueKind.Array } list)
        {
            foreach (var item in list.EnumerateArray())
            {
                if (FieldOf(item, bundles.GetProperty("count").GetString()!) is { ValueKind: JsonValueKind.Number } count
                    && count.TryGetDouble(out var size)
                    && IsCount(size)
                    && WorthOfPrice(FieldOf(item, bundles.GetProperty("price").GetString()!)) is { } worth)
                {
                    offers.TryAdd(size, worth);
                }
            }
        }

        return offers;
    }

    private long? WorthOfPrice(JsonElement? price)
    {
        if (price is not { } found
            || FieldOf(found, "amount") is not { ValueKind: JsonValueKind.Number } amount
            || FieldOf(found, "currency") is not { ValueKind: JsonValueKind.String } currency
            || !_currencies.TryGetValue(currency.GetString()!, out var value)
            || !amount.TryGetDouble(out var number)
            || number < 0)
        {
            return null;
        }

        var exact = number * value;
        var worth = Math.Round(exact);
        return Math.Abs(exact - worth) <= Tolerance && worth <= LargestExact ? (long)worth : null;
    }

    private static bool IsCount(double number) =>
        number >= 1 && number <= LargestExact && double.IsInteger(number);

    private static double? NumberOf(JsonElement owner, string property, double? fallback) =>
        owner.TryGetProperty(property, out var value)
            ? value.TryGetDouble(out var number) ? number : double.NaN
            : fallback;

    private static JsonElement? FieldOf(JsonElement owner, string key) =>
        owner.ValueKind == JsonValueKind.Object && owner.TryGetProperty(key, out var value) ? value : null;

    private static JsonElement? ValueAt(JsonElement data, string path) =>
        path.Split('.').Aggregate((JsonElement?)data, (owner, key) => owner is { } found ? FieldOf(found, key) : null);
}
