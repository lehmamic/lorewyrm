using DmTool.Domain.Compendium;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class CompendiumEntryNameTests
{
    [Theory]
    [InlineData]
    [InlineData("dnd-2024:sample-book")]
    [InlineData("dnd-2024:second-book")]
    [InlineData("dnd-2024:sample-book", "dnd-2024:second-book")]
    [InlineData("mausritter:sample-book")]
    public void ShowsTheSameNameAsTheEntry(params string[] books)
    {
        var access = new SourceAccess(books.Select(BookId.From).ToHashSet());
        EntryVariant[] variants =
        [
            new(Srd, SourceKind.Srd, Text("Open Dart"), Text("Open.")),
            new("second-book", SourceKind.Book, Text("Second Dart"), Text("Second.")),
        ];
        CompendiumEntry[] entries =
        [
            Entry(),
            Entry(variants: variants),
            Entry(variants: variants[1..]),
            Entry(variants: [variants[0] with { Name = null }]),
        ];

        foreach (var entry in entries)
        {
            var name = new CompendiumEntryName(
                entry.Id,
                entry.Name,
                entry.OriginalLanguage,
                entry.Sources,
                [.. entry.Variants.Select(variant => new VariantName(variant.Source, variant.Kind, variant.Name))]);

            Assert.Equal(entry.IsLocked(access) ? null : entry.SelectText(access).Name.Texts, name.Select(access)?.Texts);
        }
    }
}
