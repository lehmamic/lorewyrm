using DmTool.Domain.Compendium;

namespace DmTool.Testing;

public static class BookSectionFactory
{
    public static BookSection Section(
        string id = "dnd-2024:sample-book:magic:casting",
        SourceKind kind = SourceKind.Book,
        int position = 0,
        string pack = "dnd-2024-sample",
        LocalizedText? title = null,
        LocalizedText? text = null,
        IReadOnlyList<BookSectionImage>? images = null,
        IReadOnlyList<string>? untranslated = null,
        string hash = "hash") =>
        new(
            BookSectionId.From(id),
            ContentPackId.From(pack),
            kind,
            position,
            CompendiumEntryFactory.Text("Magic", "Magie"),
            title ?? CompendiumEntryFactory.Text("Casting spells", "Zauber wirken"),
            text ?? CompendiumEntryFactory.Text("Book text.", "Buchtext."),
            11,
            images ?? [],
            "en",
            untranslated ?? [],
            hash);
}
