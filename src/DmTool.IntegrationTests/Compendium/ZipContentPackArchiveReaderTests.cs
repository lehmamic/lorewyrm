using System.Text;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Infrastructure.Compendium;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

public sealed class ZipContentPackArchiveReaderTests
{
    private static readonly byte[] Pack = "{}"u8.ToArray();

    [Theory]
    [InlineData(SampleContentPack.Dnd)]
    [InlineData(SampleContentPack.Mausritter)]
    public async Task ReadsTheSameContentAsTheFolder(string name)
    {
        var sample = SampleContentPack.Load(name);

        var bundle = await Read(ContentPackArchive.Of(sample));

        Assert.Equal(sample.Pack, bundle.Pack);
        Assert.Equal(sample.Images, bundle.Images);
    }

    [Fact]
    public async Task DropsAByteOrderMarkLikeTheFolderImport()
    {
        var bundle = await Read(ContentPackArchive.Of(("pack.json", [.. Encoding.UTF8.GetPreamble(), .. Pack])));

        Assert.Equal("{}", bundle.Pack);
    }

    [Fact]
    public async Task IgnoresFilesOutsideThePackFormat()
    {
        var bundle = await Read(ContentPackArchive.Of(
            ("pack.json", Pack), ("notes.txt", [1]), ("images/", []), ("images/nested/a.png", [1]), ("../images/b.png", [1]),
            ("images/c.png", [1])));

        Assert.Equal(["c.png"], bundle.Images.Keys);
    }

    [Fact]
    public async Task RejectsWhatIsNoZip() => await AssertRejected("no valid zip archive", [1, 2, 3]);

    [Fact]
    public async Task RejectsAnArchiveWithoutPack() =>
        await AssertRejected("no pack.json at its root", ContentPackArchive.Of(("sample/pack.json", Pack)));

    [Theory]
    [InlineData("pack.json")]
    [InlineData("images/a.png")]
    public async Task RejectsDuplicateNames(string name) =>
        await AssertRejected($"contains {name} twice", ContentPackArchive.Of((name, Pack), (name, Pack)));

    [Fact]
    public async Task RejectsTooManyEntries() =>
        await AssertRejected(
            "more than 1 entries",
            ContentPackArchive.Of(("pack.json", Pack), ("images/a.png", [1])),
            new ContentPackArchiveLimits { MaxEntries = 1 });

    [Fact]
    public async Task RejectsAnArchiveThatUnpacksToTooMuchInTotal() =>
        await AssertRejected(
            "unpacks to more than 1000 bytes",
            ContentPackArchive.Of(("images/a.png", new byte[600]), ("images/b.png", new byte[600])),
            new ContentPackArchiveLimits { MaxUnpackedBytes = 1000 });

    private static async Task AssertRejected(string problem, byte[] archive, ContentPackArchiveLimits? limits = null)
    {
        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(() => Read(archive, limits));

        Assert.Contains(problem, Assert.Single(exception.Problems), StringComparison.Ordinal);
    }

    private static async Task<ContentPackBundle> Read(byte[] archive, ContentPackArchiveLimits? limits = null) =>
        await new ZipContentPackArchiveReader(limits ?? new ContentPackArchiveLimits())
            .ReadAsync(new MemoryStream(archive), TestContext.Current.CancellationToken);
}
