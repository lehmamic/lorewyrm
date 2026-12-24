namespace DmTool.Domain.Compendium;

public sealed record RenamedEntry(CompendiumEntry Current, IReadOnlyList<CompendiumEntry> Former)
{
    public string NameFor(string stored, SourceAccess access)
    {
        var current = Current.Read(access);

        return !current.Name.Texts.Values.Contains(stored) && FindFormerLanguage(stored) is { } language
            ? current.Name.Resolve(language, current.OriginalLanguage).Text
            : stored;
    }

    private string? FindFormerLanguage(string stored) =>
        Former
            .SelectMany(entry => entry.Views)
            .SelectMany(view => view.Name.Texts
                .OrderByDescending(text => text.Key == view.Layer.OriginalLanguage)
                .ThenByDescending(text => text.Key == LocalizedText.Fallback)
                .ThenBy(text => text.Key, StringComparer.Ordinal))
            .Where(text => text.Value.Trim() == stored)
            .Select(text => text.Key)
            .FirstOrDefault();
}
