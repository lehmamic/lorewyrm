using System.Text.Json.Nodes;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Commands.RestoreContentPack;
using DmTool.Application.Compendium.Commands.RetireContentPack;
using DmTool.Application.Compendium.Queries.GetContentPackRetirement;
using DmTool.Application.Compendium.Queries.ListContentPacks;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Compendium;

public sealed class ContentPackRetirementTests : IAsyncLifetime
{
    private const string Sample = SampleContentPack.Dnd;
    private const string Second = "dnd-2024-second";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly ContentPackId SamplePack = ContentPackId.From(Sample);

    private readonly HandlerContext _context = new();

    public async ValueTask InitializeAsync()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);
        await Import(SamplePackJson());
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task OnlyAdministratorsListPreviewRetireAndRestore()
    {
        _context.CurrentUser.IsAdministrator.Returns(false);
        _context.CurrentUser.IsPackagePublisher.Returns(true);
        var saved = (_context.Compendium.SavedCount, _context.ContentPacks.SavedCount);

        await Assert.ThrowsAsync<AccessDeniedException>(async () => await List());
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Preview());
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Retire());
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Restore());

        Assert.Equal(saved, (_context.Compendium.SavedCount, _context.ContentPacks.SavedCount));
    }

    [Fact]
    public async Task ListsThePacksWithTheirState()
    {
        var active = Assert.Single(await List());

        Assert.Equal((Sample, "1.0.0", 5, false, null), (active.Id, active.Version, active.EntryCount, active.IsFromPlugin, active.RetiredAt));
        Assert.Equal(2, active.SourceNames.Count);
        Assert.NotEmpty(active.RuleSystemName);
        Assert.Equal("dnd-2024", active.SystemId);
        Assert.Contains("en", active.Languages);
        Assert.Equal(_context.Clock.Now, active.ImportedAt);
        Assert.Equal(active.SourceNames, active.Sources.Select(source => source.Name));
        Assert.All(active.Sources, source => Assert.StartsWith("dnd-2024:", source.BookId));
    }

    [Fact]
    public async Task RetiringMarksEveryLayerAndSectionAndDeletesNothing()
    {
        var sections = _context.BookContent.All.Count;
        _context.Clock.Advance(Duration.FromMinutes(1));

        var retired = await Retire();

        Assert.Equal(_context.Clock.Now, retired.RetiredAt);
        Assert.Equal(5, _context.Compendium.All.Count);
        Assert.All(_context.Compendium.All, entry => Assert.Equal(_context.Clock.Now, entry.LayerOf(SamplePack)!.RetiredAt));
        Assert.Equal(sections, _context.BookContent.All.Count);
        Assert.All(await _context.BookContent.ListVersionsAsync(SamplePack, Token), section => Assert.True(section.IsRetired));
        Assert.Equal(_context.Clock.Now, (await List()).Single().RetiredAt);
    }

    [Fact]
    public async Task RestoringBringsBackWhatWasRetired()
    {
        await Retire();

        var restored = await Restore();

        Assert.Null(restored.RetiredAt);
        Assert.All(_context.Compendium.All, entry => Assert.False(entry.IsRemoved));
        Assert.All(await _context.BookContent.ListVersionsAsync(SamplePack, Token), section => Assert.False(section.IsRetired));
    }

    [Fact]
    public async Task RestoringKeepsTheLayersThatAnImportRemoved()
    {
        var smaller = SamplePackJson("1.1.0");
        var removed = smaller["entries"]![4]!["id"]!.GetValue<string>();
        smaller["entries"]!.AsArray().RemoveAt(4);
        await Import(smaller);

        Assert.Equal(4, (await Preview())!.EntryCount);
        await Retire();
        await Restore();

        Assert.Equal([removed], _context.Compendium.All.Where(entry => entry.IsRemoved).Select(entry => entry.Id.Value));
    }

    [Fact]
    public async Task ThePreviewCountsWhatNoOtherPackHas()
    {
        var alone = await Preview();
        await Import(SecondPackJson());

        var overlapping = await Preview();

        Assert.Equal(new ContentPackRetirementResponse(5, 3), alone);
        Assert.Equal(new ContentPackRetirementResponse(4, 2), overlapping);
        Assert.All(_context.Compendium.All, entry => Assert.False(entry.IsRemoved));
    }

    [Fact]
    public async Task ARetiredPackDoesNotCountForThePreviewOfAnother()
    {
        await Import(SecondPackJson());
        await Retire();

        Assert.Equal(new ContentPackRetirementResponse(1, 1), await Preview(Second));
    }

    [Fact]
    public async Task AnInterruptedRetirementCanBeRepeated()
    {
        _context.Compendium.FailAfter = 2;
        await Assert.ThrowsAsync<InvalidOperationException>(async () => await Retire());
        _context.Compendium.FailAfter = null;

        Assert.Null((await List()).Single().RetiredAt);
        Assert.Equal(new ContentPackRetirementResponse(5, 3), await Preview());

        await Retire();

        Assert.All(_context.Compendium.All, entry => Assert.True(entry.IsRemoved));
    }

    [Fact]
    public async Task ANewVersionOfAHalfRetiredPackLeavesNoMarkOfTheRetirement()
    {
        foreach (var entry in _context.Compendium.All.ToArray())
        {
            _context.Compendium.Seed(entry.WithRetired(SamplePack, _context.Clock.Now));
        }

        await _context.BookContent.SetRetiredAsync(SamplePack, _context.Clock.Now, Token);
        var smaller = SamplePackJson("1.1.0");
        var removed = smaller["entries"]![4]!["id"]!.GetValue<string>();
        smaller["entries"]!.AsArray().RemoveAt(4);

        var response = await Import(smaller);

        Assert.Equal((4, 1), (response.Changed, response.Removed));
        Assert.All(_context.Compendium.All, entry => Assert.Null(entry.LayerOf(SamplePack)!.RetiredAt));
        Assert.Equal([removed], _context.Compendium.All.Where(entry => entry.IsRemoved).Select(entry => entry.Id.Value));
        Assert.All(await _context.BookContent.ListVersionsAsync(SamplePack, Token), section => Assert.False(section.IsRetired));
    }

    [Theory]
    [InlineData("1.0.0")]
    [InlineData("2.0.0")]
    public async Task TheImportAtStartWritesNothingForARetiredPack(string version)
    {
        await Retire();
        var saved = (_context.Compendium.SavedCount, _context.BookContent.SavedCount, _context.ContentPacks.SavedCount);

        var response = await Import(SamplePackJson(version));

        Assert.Equal(ImportStatus.Unchanged, response.Status);
        var warning = Assert.Single(response.Warnings);
        Assert.Contains("is retired", warning, StringComparison.Ordinal);
        Assert.Contains("Administration > Extensions", warning, StringComparison.Ordinal);
        Assert.Equal(saved, (_context.Compendium.SavedCount, _context.BookContent.SavedCount, _context.ContentPacks.SavedCount));
        Assert.Equal("1.0.0", (await List()).Single().Version);
    }

    [Fact]
    public async Task RefusesAPackThatIsNotInstalledAndCannotPreviewIt()
    {
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Retire("dnd-2024-gone"));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(async () => await Restore("dnd-2024-gone"));
        Assert.Null(await Preview("dnd-2024-gone"));
    }

    [Fact]
    public async Task RefusesAPackOfAPluginAndWritesNothing()
    {
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("1.0.0", origin: PackOrigin.Plugin), Token);
        var saved = _context.Compendium.SavedCount;

        await Assert.ThrowsAsync<DomainException>(async () => await Retire());

        Assert.Null(await Preview());
        Assert.True((await List()).Single().IsFromPlugin);
        Assert.Equal(saved, _context.Compendium.SavedCount);
    }

    [Fact]
    public async Task RefusesToRestoreAPackWhoseReplacementAnotherPackTookOver()
    {
        const string former = "dnd-2024:spell:cinder-dart";
        var replacing = SamplePackJson("1.1.0");
        replacing["entries"]![0]!["replaces"] = new JsonArray(former);
        await Import(replacing);
        await Retire();
        var second = SecondPackJson();
        second["entries"]![0]!["id"] = "dnd-2024:spell:other-dart";
        second["entries"]![0]!["replaces"] = new JsonArray(former);
        await Import(second);

        var exception = await Assert.ThrowsAsync<InvalidInputException>(async () => await Restore());

        Assert.Contains($"{former} is replaced by more than one entry", exception.Message, StringComparison.Ordinal);
        Assert.All(_context.Compendium.All.Where(entry => entry.LayerOf(SamplePack) is not null),
            entry => Assert.NotNull(entry.LayerOf(SamplePack)!.RetiredAt));
    }

    [Fact]
    public async Task RetiringThePackThatStillHadTheFormerIdStartsTheRunOnce()
    {
        await Import(SecondPackJson());
        var former = SecondPackJson()["entries"]![0]!["id"]!.GetValue<string>();
        var renaming = SamplePackJson("1.1.0");
        renaming["entries"]![0]!["id"] = "dnd-2024:spell:renamed-dart";
        renaming["entries"]![0]!["replaces"] = new JsonArray(former);
        await Import(renaming);
        Assert.Empty(_context.MigrationRunRepository.Runs);

        await Retire(Second);
        await Restore(Second);
        await Retire(Second);

        var run = Assert.Single(_context.MigrationRunRepository.Runs);
        Assert.Equal(
            (former, "dnd-2024:spell:renamed-dart", Second),
            (Assert.Single(run.Replacements).From.Value, run.Replacements[0].To.Value, run.Cause!.Name));
    }

    [Fact]
    public async Task OnlyAnUploadBringsBackARetiredPackWhoseEntriesWereDeleted()
    {
        await Retire();
        var entry = _context.Compendium.All.First(candidate => candidate.IsRemoved);
        await _context.Compendium.DeleteAsync(entry.Id, Token);
        var pack = (await _context.ContentPacks.FindByIdAsync(SamplePack, Token))!;
        await _context.ContentPacks.SaveAsync(pack.CleanUp(_context.Clock.Now), Token);

        await Assert.ThrowsAsync<DomainException>(async () => await Restore());
        await Import(SamplePackJson());
        Assert.Equal(4, _context.Compendium.All.Count);
        Assert.NotNull(Assert.Single(await List()).CleanedUpAt);

        var prepared = await _context.ContentPackImporter.PrepareAsync(
            new ImportContentPackCommand(SamplePackJson().ToJsonString(), SampleContentPack.Load(Sample).Images),
            rules: null,
            Token,
            replacesCleanedUpPack: true);
        Assert.False(prepared.IsOfRetiredPack);
        await _context.ContentPackImporter.ApplyAsync(prepared, Token);

        Assert.Equal(5, _context.Compendium.All.Count);
        Assert.All(_context.Compendium.All, stored => Assert.False(stored.IsRemoved));
        var active = Assert.Single(await List());
        Assert.Equal((null, null), (active.RetiredAt, active.CleanedUpAt));
    }

    [Fact]
    public async Task TheImportAtStartRejectsAWrongReplacement()
    {
        var pack = SamplePackJson("1.1.0");
        pack["entries"]![0]!["replaces"] = new JsonArray(pack["entries"]![1]!["id"]!.GetValue<string>());

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Contains("still an entry of this pack", Assert.Single(exception.Problems), StringComparison.Ordinal);
    }

    private static JsonNode SamplePackJson(string version = "1.0.0")
    {
        var pack = JsonNode.Parse(SampleContentPack.Load(Sample).Pack)!;
        pack["manifest"]!["version"] = version;
        return pack;
    }

    private static JsonNode SecondPackJson()
    {
        var pack = SamplePackJson();
        pack["manifest"]!["id"] = Second;
        var entries = pack["entries"]!.AsArray();
        while (entries.Count > 1)
        {
            entries.RemoveAt(entries.Count - 1);
        }

        var books = pack["books"]!.AsArray();
        books.RemoveAt(0);
        var chapters = books[0]!["chapters"]!.AsArray();
        chapters.RemoveAt(1);
        foreach (var section in chapters[0]!["sections"]!.AsArray())
        {
            section!["text"] = new JsonObject { ["en"] = "Second text.", ["de"] = "Zweiter Text." };
        }

        return pack;
    }

    private async Task<ImportContentPackResponse> Import(JsonNode pack) =>
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(pack.ToJsonString(), SampleContentPack.Load(Sample).Images), Token);

    private async Task<IReadOnlyList<ContentPackResponse>> List() =>
        await new ListContentPacksQueryHandler(_context.ContentPacks, _context.ContentPackRetirements, _context.Policy)
            .Handle(new ListContentPacksQuery("en"), Token);

    private async Task<ContentPackRetirementResponse?> Preview(string id = Sample) =>
        await new GetContentPackRetirementQueryHandler(_context.ContentPackRetirements, _context.Policy)
            .Handle(new GetContentPackRetirementQuery(id), Token);

    private async Task<ContentPackResponse> Retire(string id = Sample) =>
        await new RetireContentPackCommandHandler(_context.ContentPackRetirements, _context.Policy)
            .Handle(new RetireContentPackCommand(id), Token);

    private async Task<ContentPackResponse> Restore(string id = Sample) =>
        await new RestoreContentPackCommandHandler(_context.ContentPackRetirements, _context.Policy)
            .Handle(new RestoreContentPackCommand(id), Token);
}
