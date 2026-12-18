using System.Globalization;
using System.Text;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal static class SearchableText
{
    public static string Language(string locale) => locale.Split('-')[0];

    public static string Normalize(string text) => text.Trim().ToLowerInvariant();

    public static string SortKey(string text) =>
        string.Concat(Normalize(text).Normalize(NormalizationForm.FormD)
            .Where(letter => CharUnicodeInfo.GetUnicodeCategory(letter) != UnicodeCategory.NonSpacingMark));

    public static Dictionary<string, string> PerLanguage(
        LocalizedText text, string originalLanguage, IEnumerable<string> untranslated, Func<string, string> value) =>
        text.Texts.Keys
            .Concat(untranslated)
            .Append(originalLanguage)
            .Append(LocalizedText.Fallback)
            .Select(Language)
            .Distinct(StringComparer.Ordinal)
            .ToDictionary(language => language, value, StringComparer.Ordinal);
}
