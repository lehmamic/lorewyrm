using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Compendium;

public sealed class PackBookTests
{
    private static readonly BookId Phb = BookId.From("dnd-2024:phb-2024");
    private static readonly BookId Srd = BookId.From("dnd-2024:srd");
    private static readonly SourceAccess WithPhb = new(new HashSet<BookId> { Phb });

    [Fact]
    public void ThePackImportedFirstShowsItsBook() =>
        Assert.Equal("z-first", ShownOf(Phb, Of(Phb, "a-later", days: 1), Of(Phb, "z-first")));

    [Fact]
    public void TheLowerPackIdDecidesBetweenEqualDates() =>
        Assert.Equal("a-pack", ShownOf(Phb, Of(Phb, "b-pack"), Of(Phb, "a-pack")));

    [Fact]
    public void ThePluginWinsForTheSrdOnly()
    {
        Assert.Equal(
            "plugin",
            ShownOf(Srd, Of(Srd, "first", SourceKind.Srd), Of(Srd, "plugin", SourceKind.Srd, PackOrigin.Plugin, days: 1)));
        Assert.Equal("first", ShownOf(Phb, Of(Phb, "first"), Of(Phb, "plugin", origin: PackOrigin.Plugin, days: 1)));
    }

    [Fact]
    public void APackWhoseFirstImportIsNotFinishedComesLast()
    {
        var unfinished = PackBook.Of(Phb, ContentPackId.From("a-unfinished"), SourceKind.Book, installed: null);

        Assert.Equal("finished", ShownOf(Phb, unfinished, Of(Phb, "finished", days: 1)));
        Assert.Equal("a-unfinished", ShownOf(Phb, unfinished));
    }

    [Fact]
    public void OnlyOpenCandidatesCount()
    {
        var closed = Of(Phb, "closed");
        var open = Of(Phb, "open", SourceKind.Srd, days: 1);

        Assert.Equal("open", PackBook.Shown([closed, open], SourceAccess.OnlyOpen)[Phb].Value);
        Assert.Empty(PackBook.Shown([closed], SourceAccess.OnlyOpen));
    }

    [Fact]
    public void EveryBookIsChosenOnItsOwn()
    {
        var shown = PackBook.Shown(
            [Of(Phb, "first"), Of(Phb, "second", days: 1), Of(Srd, "second", SourceKind.Srd, days: 1)], WithPhb);

        Assert.Equal(("first", "second", 2), (shown[Phb].Value, shown[Srd].Value, shown.Count));
    }

    private static string ShownOf(BookId book, params PackBook[] candidates) => PackBook.Shown(candidates, WithPhb)[book].Value;

    private static PackBook Of(
        BookId book, string pack, SourceKind kind = SourceKind.Book, PackOrigin origin = PackOrigin.ContentPack, int days = 0) =>
        new(book, ContentPackId.From(pack), kind, origin, WorldFactory.CreatedAt + Duration.FromDays(days));
}
