using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.Application.Characters;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Migrations;

internal static partial class MigrationTrialMessage
{
    public const int MaxLength = 300;
    public const string Unexpected = "The migration stopped with an unexpected error. The server log has the details.";
    public const string Withheld = "The migration failed. The server log has the details.";

    private const string Removed = "…";

    private static readonly TimeSpan TimeLimit = TimeSpan.FromSeconds(1);

    public static string Clean(
        string message,
        string? name,
        IEnumerable<(string Definition, string? Json)> documents,
        IEnumerable<string> entryTexts,
        RuleSystemId system)
    {
        List<string> texts = name is null ? [] : [name];
        HashSet<double> numbers = [];
        try
        {
            foreach (var (definition, json) in documents)
            {
                if (json is null)
                {
                    continue;
                }

                using var parsed = JsonDocument.Parse(json);
                var fixedNames = RulePluginSchemas.FixedPropertyLocations(definition, parsed.RootElement);
                Collect(parsed.RootElement, string.Empty, fixedNames, texts, numbers);
            }

            texts.AddRange(entryTexts);
        }
        catch (JsonException)
        {
            return Withheld;
        }

        var words = texts
            .Where(value => !CompendiumEntryId.IsValid(value))
            .SelectMany(Spellings)
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Append(system.Value)
            .Distinct()
            .OrderByDescending(value => value.Length)
            .ToLookup(value => value[0]);

        return Replace(message, words, numbers, system.Value);
    }

    private static string Replace(string message, ILookup<char, string> words, HashSet<double> numbers, string system)
    {
        var started = Stopwatch.GetTimestamp();
        var position = HostOpening().Match(message).Length;
        var shown = new StringBuilder(message, 0, position, MaxLength);
        while (position < message.Length && shown.Length <= MaxLength)
        {
            if (Stopwatch.GetElapsedTime(started) > TimeLimit)
            {
                return Withheld;
            }

            var (length, isKept) = FindAt(message, position, words, numbers, system);
            if (length > 0)
            {
                shown.Append(isKept ? message.AsSpan(position, length) : Removed);
                position += length;
                continue;
            }

            var character = message[position++];
            if (!char.IsWhiteSpace(character))
            {
                shown.Append(character);
            }
            else if (shown is [.., not ' '])
            {
                shown.Append(' ');
            }
        }

        return Cut(shown.ToString().TrimEnd());
    }

    private static (int Length, bool IsKept) FindAt(
        string message, int position, ILookup<char, string> words, HashSet<double> numbers, string system)
    {
        var id = EntryId().Match(message, position);
        var idLength = CompendiumEntryId.IsValid(id.Value) ? id.Length : 0;
        if (words[message[position]].FirstOrDefault(word => word.Length > idLength && IsWordAt(message, position, word))
            is { } found)
        {
            return (found.Length, found == system);
        }

        if (idLength > 0)
        {
            return (idLength, true);
        }

        var number = Number().Match(message, position);
        return (number.Length, !IsOneOf(numbers, number.Value));
    }

    private static bool IsWordAt(string message, int position, string word)
    {
        var end = position + word.Length;
        return message.AsSpan(position).StartsWith(word, StringComparison.Ordinal)
            && !(char.IsLetterOrDigit(word[0]) && position > 0 && IsLetterOrNumber(message[position - 1]))
            && !(char.IsLetterOrDigit(word[^1]) && end < message.Length && IsLetterOrNumber(message[end]));
    }

    private static bool IsLetterOrNumber(char character) => char.IsLetter(character) || char.IsNumber(character);

    private static void Collect(
        JsonElement element, string location, IReadOnlySet<string> fixedNames, List<string> texts, HashSet<double> numbers)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.String:
                texts.Add(element.GetString()!);
                break;
            case JsonValueKind.Number:
                numbers.Add(Math.Abs(element.GetDouble()));
                break;
            case JsonValueKind.Array:
                foreach (var (index, item) in element.EnumerateArray().Index())
                {
                    Collect(item, $"{location}/{index}", fixedNames, texts, numbers);
                }

                break;
            case JsonValueKind.Object:
                foreach (var property in element.EnumerateObject())
                {
                    var place = RulePluginSchemas.PropertyLocation(location, property.Name);
                    if (!fixedNames.Contains(place))
                    {
                        texts.Add(WithoutEntryId(property.Name));
                    }

                    Collect(property.Value, place, fixedNames, texts, numbers);
                }

                break;
        }
    }

    private static string WithoutEntryId(string name) =>
        PickKeys.Split(name).Base is var key && key.Split('#', 2) is [var id, var choice] && CompendiumEntryId.IsValid(id)
            ? choice
            : key;

    private static bool IsOneOf(HashSet<double> numbers, string text) =>
        double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var number)
        && numbers.Contains(Math.Abs(number));

    private static string[] Spellings(string value) =>
    [
        value,
        value.Trim(),
        JsonSerializer.Serialize(value)[1..^1],
        AsJsonStringify(value),
        RulePluginSchemas.PropertyLocation(string.Empty, value)[1..],
    ];

    private static string AsJsonStringify(string value) =>
        EscapedByJsonStringify().Replace(value, match => match.ValueSpan[0] switch
        {
            '"' => "\\\"",
            '\\' => @"\\",
            '\b' => @"\b",
            '\f' => @"\f",
            '\n' => @"\n",
            '\r' => @"\r",
            '\t' => @"\t",
            var character => $"\\u{(int)character:x4}",
        });

    private static string Cut(string message)
    {
        if (message.Length <= MaxLength)
        {
            return message;
        }

        return message[..(char.IsHighSurrogate(message[MaxLength - 1]) ? MaxLength - 1 : MaxLength)];
    }

    [GeneratedRegex(@"[""\\\x00-\x1F]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]")]
    private static partial Regex EscapedByJsonStringify();

    [GeneratedRegex(@"^Plugin [a-z0-9@.+-]+ \([A-Za-z]+\): ")]
    private static partial Regex HostOpening();

    [GeneratedRegex(@"\G(?<![\p{L}\p{N}-])[a-z0-9-]+:[a-z0-9-]+:[a-z0-9-]+(?![\p{L}\p{N}])")]
    private static partial Regex EntryId();

    [GeneratedRegex(@"\G(?:(?<![\p{L}\p{N}])-)?[0-9]+(?:\.[0-9]+)*(?:[eE][+-]?[0-9]+)?")]
    private static partial Regex Number();
}
