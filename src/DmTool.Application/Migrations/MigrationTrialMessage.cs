using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Migrations;

internal static partial class MigrationTrialMessage
{
    public const int MaxLength = 300;
    public const string Unexpected = "The migration stopped with an unexpected error. The server log has the details.";
    public const string Withheld = "The migration failed. The server log has the details.";

    private const string Removed = "…";
    private const string LetterOrDigit = @"[\p{L}\p{N}]";

    private static readonly JsonSerializerOptions AsInScripts = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public static string Clean(string message, string? name, IEnumerable<string?> documents, RuleSystemId system)
    {
        List<string> values = name is null ? [] : [name];
        try
        {
            foreach (var document in documents.OfType<string>())
            {
                using var parsed = JsonDocument.Parse(document);
                Collect(parsed.RootElement, values);
            }
        }
        catch (JsonException)
        {
            return Withheld;
        }

        var ids = IdCandidate().Matches(message).Select(match => match.Value).Where(CompendiumEntryId.IsValid)
            .ToHashSet(StringComparer.Ordinal);
        string[] hidden =
        [
            .. values
                .Where(value => value != system.Value && !CompendiumEntryId.IsValid(value))
                .SelectMany(Spellings)
                .Where(value => !string.IsNullOrWhiteSpace(value)),
        ];
        if (hidden.Length > 0)
        {
            var pattern = string.Join('|', hidden.Concat(ids).Distinct().OrderByDescending(value => value.Length).Select(Word));
            message = Regex.Replace(message, pattern, match => ids.Contains(match.Value) ? match.Value : Removed);
        }

        return Cut(Whitespace().Replace(message, " ").Trim());
    }

    private static void Collect(JsonElement element, List<string> values)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.String:
                values.Add(element.GetString()!);
                break;
            case JsonValueKind.Array:
                foreach (var item in element.EnumerateArray())
                {
                    Collect(item, values);
                }

                break;
            case JsonValueKind.Object:
                foreach (var property in element.EnumerateObject())
                {
                    Collect(property.Value, values);
                }

                break;
        }
    }

    private static string[] Spellings(string value) =>
    [
        value,
        value.Trim(),
        JsonSerializer.Serialize(value)[1..^1],
        JsonSerializer.Serialize(value, AsInScripts)[1..^1],
    ];

    private static string Word(string value) =>
        (char.IsLetterOrDigit(value[0]) ? $"(?<!{LetterOrDigit})" : string.Empty)
        + Regex.Escape(value)
        + (char.IsLetterOrDigit(value[^1]) ? $"(?!{LetterOrDigit})" : string.Empty);

    private static string Cut(string message)
    {
        if (message.Length <= MaxLength)
        {
            return message;
        }

        return message[..(char.IsHighSurrogate(message[MaxLength - 1]) ? MaxLength - 1 : MaxLength)];
    }

    [GeneratedRegex("[a-z0-9-]+:[a-z0-9-]+:[a-z0-9-]+")]
    private static partial Regex IdCandidate();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();
}
