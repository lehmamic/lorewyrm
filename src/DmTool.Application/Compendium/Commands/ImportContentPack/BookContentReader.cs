using System.Text.Json;
using System.Text.RegularExpressions;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed partial class BookContentReader(
    ContentPackId packId,
    RuleSystemId systemId,
    string originalLanguage,
    IReadOnlyList<string> languages,
    IReadOnlyDictionary<string, ContentSource> sources,
    ContentPackImages images,
    List<string> problems)
{
    private const string ImageFolder = "images/";
    private const string EntryScheme = "entry:";
    private const string SectionScheme = "section:";

    public IReadOnlyList<BookSection> Read(JsonElement root)
    {
        if (ContentPackJson.Optional(root, "books") is not { } books)
        {
            return [];
        }

        var result = new List<BookSection>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var book in books.EnumerateArray())
        {
            var id = ContentPackJson.String(book, "source");
            if (!seen.Add(id))
            {
                problems.Add($"{id}: the book is in the pack twice");
            }
            else if (!sources.TryGetValue(id, out var source))
            {
                problems.Add($"{id}: the source {id} is not declared in the manifest");
            }
            else
            {
                result.AddRange(ReadBook(book, source));
            }
        }

        return result;
    }

    private List<BookSection> ReadBook(JsonElement book, ContentSource source)
    {
        var chapters = book.GetProperty("chapters").EnumerateArray()
            .Select(chapter => (Id: ContentPackJson.String(chapter, "id"), Element: chapter))
            .ToArray();
        var sections = chapters
            .SelectMany(chapter => chapter.Element.GetProperty("sections").EnumerateArray()
                .Select(section => (
                    Path: $"{chapter.Id}/{ContentPackJson.String(section, "id")}",
                    Chapter: chapter.Id,
                    ChapterTitle: ContentPackJson.Text(chapter.Element.GetProperty("title")),
                    Element: section)))
            .ToArray();

        var problemsBefore = problems.Count;
        problems.AddRange(Duplicates(chapters.Select(chapter => chapter.Id)).Select(id => $"{source.Id}:{id}: duplicate chapter"));
        problems.AddRange(Duplicates(sections.Select(section => section.Path)).Select(path => $"{source.Id}:{path}: duplicate section"));
        if (problems.Count > problemsBefore)
        {
            return [];
        }

        var targets = new BookTargets(
            sections.ToDictionary(
                section => section.Path,
                section => ContentPackJson.Text(section.Element.GetProperty("text")),
                StringComparer.Ordinal),
            originalLanguage);
        return
        [
            .. sections.Select((section, position) =>
                ReadSection(source, position, section.Path, section.Chapter, section.ChapterTitle, section.Element, targets)),
        ];
    }

    private BookSection ReadSection(
        ContentSource source,
        int position,
        string path,
        string chapter,
        LocalizedText chapterTitle,
        JsonElement element,
        BookTargets book)
    {
        var where = $"{source.Id}:{path}";
        var title = ContentPackJson.Text(element.GetProperty("title"));
        var text = ContentPackJson.Text(element.GetProperty("text"));
        var untranslated = ContentPackJson.Strings(element, "untranslated");

        foreach (var language in languages.Except(untranslated, StringComparer.Ordinal))
        {
            if (!title.Has(language))
            {
                problems.Add($"{where}: the title has no '{language}' text (add it or list the language in untranslated)");
            }

            if (!text.Has(language))
            {
                problems.Add($"{where}: the text has no '{language}' text (add it or list the language in untranslated)");
            }
        }

        var targets = text.Texts
            .SelectMany(entry => TargetPattern().Matches(entry.Value)
                .Select(match => (Language: entry.Key, IsImage: match.Groups[1].Length > 0, Target: match.Groups[2].Value)))
            .ToArray();
        problems.AddRange(targets
            .Where(target => !target.IsImage)
            .Select(target => LinkProblem(where, target.Language, target.Target, book))
            .OfType<string>()
            .Distinct());
        var (sectionImages, hashes) =
            ReadImages(where, targets.Where(target => target.IsImage).Select(target => target.Target).Distinct());

        return new BookSection(
            BookSectionId.Of(BookId.Of(systemId, source.Id), chapter, ContentPackJson.String(element, "id")),
            packId,
            source.Kind,
            position,
            chapterTitle,
            title,
            text,
            ContentPackJson.Optional(element, "page")?.GetInt32(),
            sectionImages,
            originalLanguage,
            untranslated,
            ContentPackJson.Hash(
            [
                ContentPackReader.CurrentDerivation,
                element.GetRawText(),
                $"{source.Kind}",
                $"{position}",
                originalLanguage,
                .. languages,
                .. chapterTitle.Texts.OrderBy(entry => entry.Key, StringComparer.Ordinal).Select(entry => $"{entry.Key}={entry.Value}"),
                .. hashes,
            ]));
    }

    private static string? LinkProblem(string where, string language, string target, BookTargets book)
    {
        if (target.StartsWith(EntryScheme, StringComparison.Ordinal) && !CompendiumEntryId.IsValid(target[EntryScheme.Length..]))
        {
            return $"{where}: {target} is no link to a compendium entry";
        }

        if (!target.StartsWith(SectionScheme, StringComparison.Ordinal))
        {
            return null;
        }

        var parts = target[SectionScheme.Length..].Split('#', 2);
        if (!book.Has(parts[0]))
        {
            return $"{where}: {target} links to no section of the book";
        }

        return parts.Length == 2 && book.LanguageWithoutHeading(parts[0], language, Uri.UnescapeDataString(parts[1])) is { } checkedLanguage
            ? $"{where}: {target} links to no heading of the '{checkedLanguage}' text of the section"
            : null;
    }

    private (List<BookSectionImage> Images, List<string> Hashes) ReadImages(string where, IEnumerable<string> targets)
    {
        var result = new List<BookSectionImage>();
        var hashes = new List<string>();
        foreach (var target in targets)
        {
            if (!target.StartsWith(ImageFolder, StringComparison.Ordinal))
            {
                problems.Add($"{where}: the image {target} must be a file in {ImageFolder}");
            }
            else if (images.Read(where, target[ImageFolder.Length..]) is { } image)
            {
                result.Add(new BookSectionImage(target[ImageFolder.Length..], image.Id));
                hashes.Add(image.Hash);
            }
        }

        return (result, hashes);
    }

    private static IEnumerable<string> Duplicates(IEnumerable<string> values) =>
        values.GroupBy(value => value, StringComparer.Ordinal).Where(group => group.Count() > 1).Select(group => group.Key);

    private sealed class BookTargets(IReadOnlyDictionary<string, LocalizedText> texts, string originalLanguage)
    {
        private readonly Dictionary<(string Path, string Language), IReadOnlyList<string>> _slugs = [];

        public bool Has(string path) => texts.ContainsKey(path);

        // Null when the text shown for the language has the heading.
        public string? LanguageWithoutHeading(string path, string language, string slug)
        {
            var shown = texts[path].Resolve(language, originalLanguage);
            if (!_slugs.TryGetValue((path, shown.Language), out var slugs))
            {
                _slugs[(path, shown.Language)] = slugs = HeadingSlugs.Of(shown.Text);
            }

            return slug.Length > 0 && slugs.Contains(slug, StringComparer.Ordinal) ? null : shown.Language;
        }
    }

    [GeneratedRegex(@"(!?)\[[^\]]*\]\(\s*<?([^)\s>]+)")]
    private static partial Regex TargetPattern();
}
