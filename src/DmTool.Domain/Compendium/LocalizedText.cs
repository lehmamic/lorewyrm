namespace DmTool.Domain.Compendium;

public sealed class LocalizedText
{
    public const string Fallback = "en";

    public LocalizedText(IReadOnlyDictionary<string, string> texts)
    {
        var filled = texts
            .Where(text => !string.IsNullOrWhiteSpace(text.Value))
            .ToDictionary(text => text.Key, text => text.Value, StringComparer.Ordinal);

        if (filled.Count == 0)
        {
            throw new DomainException("A localized text needs at least one language.");
        }

        Texts = filled;
    }

    public IReadOnlyDictionary<string, string> Texts { get; }

    public bool Has(string language) => Texts.ContainsKey(language);

    public ResolvedText Resolve(string locale, string originalLanguage)
    {
        foreach (var language in new[] { locale, Language(locale), originalLanguage, Fallback })
        {
            if (Texts.TryGetValue(language, out var text))
            {
                return new ResolvedText(text, language);
            }
        }

        var first = Texts.OrderBy(text => text.Key, StringComparer.Ordinal).First();
        return new ResolvedText(first.Value, first.Key);
    }

    private static string Language(string locale) => locale.Split('-')[0];
}
