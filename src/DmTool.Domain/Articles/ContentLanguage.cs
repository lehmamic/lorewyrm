using System.Text.RegularExpressions;
using Vogen;

namespace DmTool.Domain.Articles;

[ValueObject<string>]
public readonly partial struct ContentLanguage
{
    public static readonly ContentLanguage German = From("de");
    public static readonly ContentLanguage English = From("en");

    public static ContentLanguage Fallback => English;

    // What texts were written in before they had a language.
    public static ContentLanguage Migrated => German;

    public static IReadOnlyList<ContentLanguage> Supported => [German, English];

    public static ContentLanguage Of(string? code) =>
        code is not null && CodePattern().IsMatch(code) ? From(code) : throw Unsupported(code);

    public static ContentLanguage OfLocale(string? locale)
    {
        var code = locale?.Split('-')[0];

        foreach (var language in Supported)
        {
            if (language.Value == code)
            {
                return language;
            }
        }

        return Fallback;
    }

    // Only writing is limited: a newer server may have stored a language this one does not know.
    public ContentLanguage EnsureSupported() => Supported.Contains(this) ? this : throw Unsupported(Value);

    private static DomainException Unsupported(string? code) =>
        new($"The language '{code}' is not supported. Use {string.Join(" or ", Supported.Select(language => $"'{language.Value}'"))}.");

    private static Validation Validate(string value) =>
        value is not null && CodePattern().IsMatch(value)
            ? Validation.Ok
            : Validation.Invalid("A language is a lower-case code such as 'de'.");

    [GeneratedRegex(@"\A[a-z]{2,3}\z")]
    private static partial Regex CodePattern();
}
