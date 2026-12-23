using System.Text;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Packages;
using DmTool.Infrastructure.Packages;
using DmTool.IntegrationTests.Compendium;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Packages;

public sealed class ZipPackageArchiveReaderTests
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
    public async Task ReadsEveryPartOfAPlugin()
    {
        var content = await Read(ContentPackArchive.Of(
            ("manifest.json", "manifest"u8.ToArray()), ("system.js", "script"u8.ToArray()), ("pack.json", "pack"u8.ToArray()),
            ("golden.json", "golden"u8.ToArray()), ("migrations/1.json", [1]), ("compendium/readme.txt", [1]),
            ("compendium/b/pack.json", "b"u8.ToArray()), ("compendium/b/images/toad.png", [2]),
            ("compendium/a/", []), ("compendium/a/pack.json", "a"u8.ToArray())));

        Assert.Equal(
            ("manifest", "script", "pack", "golden"), (content.Manifest, content.Script, content.Pack, content.GoldenCases));
        Assert.Empty(content.Images);
        Assert.Equal([("a", "a"), ("b", "b")], content.Compendium.Select(bundle => (bundle.Name, bundle.Pack)));
        Assert.Empty(content.Compendium[0].Images);
        Assert.Equal([2], content.Compendium[1].Images["toad.png"]);
    }

    [Fact]
    public async Task FilesInAnotherFolderAreNoPartOfThePackage()
    {
        var content = await Read(ContentPackArchive.Of(("sample/pack.json", Pack), ("sample/system.js", Pack)));

        Assert.Equal((null, null), (content.Pack, content.Script));
    }

    [Fact]
    public async Task RejectsACompendiumFolderWithoutPack() =>
        await AssertRejected(
            "compendium/srd: the folder has no pack.json", ContentPackArchive.Of(("compendium/srd/images/a.png", [1])));

    [Theory]
    [InlineData("pack.json")]
    [InlineData("images/a.png")]
    [InlineData("system.js")]
    [InlineData("compendium/srd/pack.json")]
    public async Task RejectsDuplicateNames(string name) =>
        await AssertRejected($"contains {name} twice", ContentPackArchive.Of((name, Pack), (name, Pack)));

    [Fact]
    public async Task RejectsTooManyEntries() =>
        await AssertRejected(
            "more than 1 entries",
            ContentPackArchive.Of(("pack.json", Pack), ("images/a.png", [1])),
            new PackageArchiveLimits { MaxEntries = 1 });

    [Fact]
    public async Task RejectsAnArchiveThatUnpacksToTooMuchInTotal() =>
        await AssertRejected(
            "unpacks to more than 1000 bytes",
            ContentPackArchive.Of(("images/a.png", new byte[600]), ("compendium/srd/images/b.png", new byte[600])),
            new PackageArchiveLimits { MaxUnpackedBytes = 1000 });

    private static async Task AssertRejected(string problem, byte[] archive, PackageArchiveLimits? limits = null)
    {
        var exception = await Assert.ThrowsAsync<PackageRejectedException>(() => Read(archive, limits));

        Assert.Contains(problem, Assert.Single(exception.Problems), StringComparison.Ordinal);
    }

    private static async Task<PackageContent> Read(byte[] archive, PackageArchiveLimits? limits = null) =>
        await new ZipPackageArchiveReader(limits ?? new PackageArchiveLimits())
            .ReadAsync(new MemoryStream(archive), TestContext.Current.CancellationToken);
}
