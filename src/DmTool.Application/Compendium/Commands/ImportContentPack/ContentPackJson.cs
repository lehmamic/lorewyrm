using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal static class ContentPackJson
{
    public static string String(JsonElement element, string property) => element.GetProperty(property).GetString()!;

    public static LocalizedText Text(JsonElement element) =>
        new(element.EnumerateObject().ToDictionary(
            property => property.Name, property => property.Value.GetString()!, StringComparer.Ordinal));

    public static EntryForms ReadForms(JsonElement element) =>
        new(Forms(element, "wordForms"), Forms(element, "listForms"));

    private static Dictionary<string, IReadOnlyList<string>> Forms(JsonElement element, string property) =>
        Optional(element, property) is { } languages
            ? languages.EnumerateObject().ToDictionary(
                language => language.Name,
                IReadOnlyList<string> (language) => [.. language.Value.EnumerateArray().Select(form => form.GetString()!)],
                StringComparer.Ordinal)
            : [];

    public static JsonElement? Optional(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) ? value : null;

    public static string? Raw(JsonElement element, string property) => Optional(element, property)?.GetRawText();

    public static string[] Strings(JsonElement element, string property) =>
        Optional(element, property) is { } list ? [.. list.EnumerateArray().Select(item => item.GetString()!)] : [];

    public static string Hash(params string[] parts) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join('\0', parts))));
}
