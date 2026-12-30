using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Testing;
using NodaTime;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class ImportContentPackTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly ContentPackId SamplePack = ContentPackId.From(SampleContentPack.Dnd);

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task ImportsEveryEntryOfAValidPack()
    {
        var response = await Import(Sample());

        Assert.Equal(ImportStatus.Imported, response.Status);
        Assert.Equal(5, response.Added);
        Assert.Equal(5, _context.Compendium.All.Count);
        Assert.Equal(1, _context.ContentPacks.SavedCount);
    }

    [Fact]
    public async Task ReadsSourcesVariantsAndRules()
    {
        await Import(Sample());

        var veil = Entry("dnd-2024:spell:frost-veil").MainLayer;
        Assert.Equal([new EntrySource("sample-book", SourceKind.Book, 13)], veil.Sources);
        Assert.Equal(SourceKind.Srd, Assert.Single(veil.Variants).Kind);
        Assert.Contains("\"save\"", veil.Rules.Rolls, StringComparison.Ordinal);
        Assert.Contains("\"all\"", Entry("dnd-2024:feat:keen-caster").MainLayer.Rules.Prerequisites, StringComparison.Ordinal);
        Assert.Equal(["de"], Entry("dnd-2024:rule:sample-rule").MainLayer.Untranslated);
    }

    [Fact]
    public async Task StoresTheImageUnderAnIdDerivedFromItsContent()
    {
        await Import(Sample());
        var first = Entry("dnd-2024:monster:cave-toad").MainLayer.Image!.ImageId;

        var again = new HandlerContext();
        await Handler(again).Handle(Command(Sample()), Token);

        Assert.Equal(first, again.Compendium.All.Single(entry => entry.MainLayer.Image is not null).MainLayer.Image!.ImageId);
        await _context.Images.Received(1).SaveAsync(
            Arg.Is<StoredImage>(image => image.Id == first && image.UploadedBy == null && image.ContentType == "image/png"),
            Token);
    }

    [Fact]
    public async Task ImportingTheSamePackAgainChangesNothing()
    {
        await Import(Sample());
        var saved = _context.Compendium.SavedCount;

        var again = await Import(Sample());

        Assert.Equal(ImportStatus.Unchanged, again.Status);
        Assert.Equal(5, again.Unchanged);
        Assert.Equal(saved, _context.Compendium.SavedCount);
        Assert.Equal(1, _context.ContentPacks.SavedCount);
    }

    [Fact]
    public async Task TheStartImportsAPackThatAPluginBroughtBefore()
    {
        await _context.ContentPacks.SaveAsync(ContentPackFactory.Pack("0.9.0", origin: PackOrigin.Plugin), Token);

        var response = await Import(Sample());

        Assert.Equal(ImportStatus.Imported, response.Status);
        Assert.Equal(PackOrigin.ContentPack, Assert.Single(await _context.ContentPacks.ListAsync(Token)).Origin);
    }

    [Fact]
    public async Task OtherContentUnderTheSameVersionIsAConflictThatTheStartOverrules()
    {
        await Import(Sample());
        var pack = Sample();
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";

        var import = await Prepare(pack);
        Assert.Contains("dnd-2024-sample 1.0.0 is already installed with other content", import.Conflict, StringComparison.Ordinal);

        Assert.Equal(ImportStatus.Updated, (await Import(pack)).Status);
        Assert.Equal("Glutgeschoss", Entry("dnd-2024:spell:ember-dart").MainLayer.Name.Texts["de"]);
    }

    [Theory]
    [InlineData("1.1.0-dev.20261223101500", false)]
    [InlineData("1.1.0-beta.1", true)]
    [InlineData("1.1.0", true)]
    public async Task OnlyADevelopmentVersionTakesOtherContentWithoutAConflict(string version, bool isConflict)
    {
        var pack = Sample();
        pack["manifest"]!["version"] = version;
        await Import(pack);
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";

        Assert.Equal(isConflict, (await Prepare(pack)).Conflict is not null);
    }

    [Fact]
    public async Task ThePackHasTheTimeAtWhichItsEntriesWereWritten()
    {
        var checkedAt = _context.Clock.Now;
        var import = await Prepare(Sample());
        _context.Clock.Advance(Duration.FromMinutes(1));

        await _context.ContentPackImporter.ApplyAsync(import, Token);

        var installed = Assert.Single(await _context.ContentPacks.ListAsync(Token));
        Assert.Equal(checkedAt + Duration.FromMinutes(1), installed.ImportedAt);
        Assert.Equal(import.Parsed.Pack.ContentHash, installed.ContentHash);
    }

    [Fact]
    public async Task ANewVersionIsNoConflict()
    {
        await Import(Sample());
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";

        Assert.Null((await Prepare(pack)).Conflict);
    }

    [Fact]
    public async Task AnInterruptedImportCanBeRepeatedWithTheSameVersion()
    {
        await Import(Sample());
        var installed = Assert.Single(await _context.ContentPacks.ListAsync(Token));
        await _context.ContentPacks.SaveAsync(installed.WithoutContentHash(), Token);
        var pack = Sample();
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";

        Assert.Null((await Prepare(pack)).Conflict);
    }

    [Fact]
    public async Task TheSameContentStoredUnderAnOlderDerivationIsNoConflict()
    {
        var parsed = (await Prepare(Sample())).Parsed;
        await Import(Sample());
        var installed = Assert.Single(await _context.ContentPacks.ListAsync(Token));

        Assert.Contains(installed.ContentHash, parsed.HashesOfEveryDerivation);
        Assert.Null(ContentPackImporter.ConflictWith(
            installed, parsed with { HashesOfEveryDerivation = [installed.ContentHash, "hash of a later derivation"] }));
        Assert.NotNull(ContentPackImporter.ConflictWith(
            installed, parsed with { HashesOfEveryDerivation = ["hash of a later derivation"] }));
    }

    [Fact]
    public async Task PreparingChangesNothing()
    {
        await Import(Sample());
        var saved = (_context.Compendium.SavedCount, _context.ContentPacks.SavedCount, _context.BookContent.SavedCount);
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["entries"]!.AsArray().RemoveAt(4);

        var import = await Prepare(pack);

        Assert.Equal(1, import.Response.Removed);
        Assert.False(Entry("dnd-2024:rule:sample-rule").IsRemoved);
        Assert.Equal(
            saved, (_context.Compendium.SavedCount, _context.ContentPacks.SavedCount, _context.BookContent.SavedCount));
    }

    [Fact]
    public async Task ANewVersionWritesOnlyChangedEntries()
    {
        await Import(Sample());
        var saved = _context.Compendium.SavedCount;
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";

        var response = await Import(pack);

        Assert.Equal(ImportStatus.Updated, response.Status);
        Assert.Equal((0, 1, 4, 0), (response.Added, response.Changed, response.Unchanged, response.Removed));
        Assert.Equal(saved + 1, _context.Compendium.SavedCount);
        Assert.Equal("Glutgeschoss", Entry("dnd-2024:spell:ember-dart").MainLayer.Name.Texts["de"]);
    }

    [Fact]
    public async Task ANewVersionThatOnlyChangesASourceKindUpdatesTheEntriesOfThatSource()
    {
        await Import(Sample());
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["manifest"]!["sources"]![1]!["kind"] = "srd";

        var response = await Import(pack);

        Assert.Equal(ImportStatus.Updated, response.Status);
        Assert.Equal((0, 4, 1, 0), (response.Added, response.Changed, response.Unchanged, response.Removed));
        Assert.All(
            _context.Compendium.All.SelectMany(entry => entry.Sources).Where(source => source.Source == "sample-book"),
            source => Assert.Equal(SourceKind.Srd, source.Kind));
    }

    [Fact]
    public async Task EntriesLeftOutOfANewVersionAreMarkedAsRemoved()
    {
        await Import(Sample());
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["entries"]!.AsArray().RemoveAt(4);

        var response = await Import(pack);

        Assert.Equal(1, response.Removed);
        Assert.Equal(_context.Clock.GetCurrentInstant(), Entry("dnd-2024:rule:sample-rule").RemovedAt);
    }

    [Fact]
    public async Task GoingBackToTheOldVersionAfterAnInterruptedUpdateRestoresEveryEntry()
    {
        await Import(Sample());
        var before = _context.Compendium.All.Select(entry => (entry.Id, entry.MainLayer.ContentHash)).ToHashSet();
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";
        pack["entries"]![1]!["name"]!["de"] = "Reifschleier";
        pack["entries"]!.AsArray().RemoveAt(4);
        _context.Compendium.FailAfter = 1;
        await Assert.ThrowsAsync<InvalidOperationException>(async () => await Import(pack));
        _context.Compendium.FailAfter = null;
        Assert.Equal("Glutgeschoss", Entry("dnd-2024:spell:ember-dart").MainLayer.Name.Texts["de"]);

        var response = await Import(Sample());

        Assert.Equal(ImportStatus.Updated, response.Status);
        Assert.Equal(before, _context.Compendium.All.Select(entry => (entry.Id, entry.MainLayer.ContentHash)).ToHashSet());
        Assert.DoesNotContain(_context.Compendium.All, entry => entry.IsRemoved);
        Assert.Equal(ImportStatus.Unchanged, (await Import(Sample())).Status);
    }

    [Fact]
    public async Task AnInvalidEntryRejectsThePackWithoutWritingAnything()
    {
        var pack = Sample();
        pack["entries"]![1]!["sources"]![0]!["source"] = "unknown-book";
        pack["entries"]![2]!["name"]!.AsObject().Remove("de");

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Equal(2, exception.Problems.Count);
        Assert.Contains("dnd-2024:spell:frost-veil: the source unknown-book is not declared in the manifest", exception.Problems);
        Assert.Contains(exception.Problems, problem => problem.StartsWith("dnd-2024:monster:cave-toad: the name has no 'de' text", StringComparison.Ordinal));
        Assert.Empty(_context.Compendium.All);
        Assert.Equal(0, _context.ContentPacks.SavedCount);
        await _context.Images.DidNotReceiveWithAnyArgs().SaveAsync(null!, Token);
    }

    [Fact]
    public async Task AnEntryThatHoldsItselfRejectsThePack()
    {
        var pack = Sample();
        pack["entries"]![0]!["contents"] = new JsonArray(
            new JsonObject { ["entry"] = pack["entries"]![0]!["id"]!.GetValue<string>(), ["quantity"] = 1 });

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Equal(["entry 'dnd-2024:spell:ember-dart' holds itself, take it out of its contents"], exception.Problems);
    }

    [Fact]
    public async Task AMissingGermanDescriptionIsRejectedUnlessMarkedAsUntranslated()
    {
        var pack = Sample();
        pack["entries"]![0]!["description"]!.AsObject().Remove("de");

        var rejected = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));
        Assert.Contains("description has no 'de' text", Assert.Single(rejected.Problems), StringComparison.Ordinal);

        pack["entries"]![0]!["untranslated"] = new JsonArray("de");
        Assert.Equal(ImportStatus.Imported, (await Import(pack)).Status);
    }

    [Fact]
    public async Task AMissingGermanSummaryIsRejectedUnlessMarkedAsUntranslated()
    {
        var pack = Sample();
        pack["entries"]![0]!["summary"]!.AsObject().Remove("de");

        var rejected = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));
        Assert.Contains("summary has no 'de' text", Assert.Single(rejected.Problems), StringComparison.Ordinal);

        pack["entries"]![0]!["untranslated"] = new JsonArray("de");
        Assert.Equal(ImportStatus.Imported, (await Import(pack)).Status);
    }

    [Fact]
    public async Task ASummaryHasAtMost300Characters()
    {
        var pack = Sample();
        var summary = pack["entries"]![0]!["summary"]!.AsObject();
        summary["en"] = new string('x', 301);

        var rejected = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));
        Assert.Contains(rejected.Problems, problem => problem.StartsWith("/entries/0/summary/en:", StringComparison.Ordinal));

        summary["en"] = new string('x', 300);
        Assert.Equal(ImportStatus.Imported, (await Import(pack)).Status);
    }

    [Fact]
    public async Task ReadsTheWordFormsAndListFormsOfEntriesAndVariants()
    {
        var pack = Sample();
        var veil = pack["entries"]!.AsArray().Single(entry => entry!["id"]!.GetValue<string>() == "dnd-2024:spell:frost-veil")!;
        veil["wordForms"] = new JsonObject { ["de"] = new JsonArray("Frostschleiers") };
        veil["variants"]![0]!["listForms"] = new JsonObject { ["en"] = new JsonArray("Veil") };

        await Import(pack);

        var layer = Entry("dnd-2024:spell:frost-veil").MainLayer;
        Assert.Equal(["Frostschleiers"], layer.Forms.WordFormsIn("de"));
        Assert.Empty(layer.Forms.WordFormsIn("en"));
        var variant = Assert.Single(layer.Variants);
        Assert.Equal(["Veil"], variant.Forms.ListFormsIn("en"));
        Assert.Empty(variant.Forms.WordFormsIn("de"));
    }

    [Theory]
    [InlineData("wordForms", "Fog")]
    [InlineData("wordForms", "Fog, thick")]
    [InlineData("wordForms", " Fogs")]
    [InlineData("listForms", "Fog ")]
    [InlineData("listForms", "")]
    [InlineData("listForms", "Fog · Mist")]
    [InlineData("listForms", "Fog (6 m)")]
    public async Task AFormThatNoTextCouldHoldIsRejected(string field, string form)
    {
        var pack = Sample();
        pack["entries"]![0]![field] = new JsonObject { ["en"] = new JsonArray(form) };

        var rejected = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Contains(
            rejected.Problems, problem => problem.StartsWith($"/entries/0/{field}/en/0:", StringComparison.Ordinal));
    }

    [Fact]
    public async Task APackWithoutAnySummaryIsImportedAsBefore()
    {
        var pack = Sample();
        foreach (var entry in pack["entries"]!.AsArray())
        {
            entry!.AsObject().Remove("summary");
        }

        Assert.Equal(ImportStatus.Imported, (await Import(pack)).Status);
        Assert.All(_context.Compendium.All, entry => Assert.Null(entry.MainLayer.Summary));
    }

    [Theory]
    [InlineData("1.0.0")]
    [InlineData("1.0.0-beta.1")]
    public async Task ImportsAPackOfASystemThatHasOnlyAnInstalledPlugin(string version)
    {
        _context.Has(PluginOf("chess", version));
        var pack = JsonNode.Parse(Sample().ToJsonString().Replace("dnd-2024", "chess", StringComparison.Ordinal))!;

        Assert.Equal(ImportStatus.Imported, (await Import(pack)).Status);
    }

    [Theory]
    [InlineData("entries/0/id", "mausritter:spell:ember-dart", "must start with dnd-2024:")]
    [InlineData("entries/0/id", "dnd-2024:feat:ember-dart", "must contain the type spell")]
    [InlineData("entries/1/id", "dnd-2024:spell:ember-dart", "the id is used twice")]
    [InlineData("entries/2/image/file", "missing.png", "the image missing.png is missing")]
    [InlineData("manifest/system", "unknown-system", "not in the catalog and has no installed plugin")]
    [InlineData("entries/0/type", "Not A Slug", "/entries/0/type")]
    public async Task RejectsPacksThatBreakTheRules(string path, string value, string problem)
    {
        var pack = Sample();
        var parts = path.Split('/');
        var parent = parts[..^1].Aggregate((JsonNode)pack, (node, part) => int.TryParse(part, out var index) ? node[index]! : node[part]!);
        parent[parts[^1]] = value;

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Contains(exception.Problems, candidate => candidate.Contains(problem, StringComparison.Ordinal));
        Assert.Empty(_context.Compendium.All);
    }

    [Fact]
    public async Task KeepsTheCoverOfASourceAndStoresItsPicture()
    {
        await Import(Sample());

        var sources = Assert.Single(await _context.ContentPacks.ListAsync(Token)).Sources.ToDictionary(source => source.Id);
        Assert.Null(sources["sample-srd"].Cover);
        var cover = Assert.NotNull(sources["sample-book"].Cover);
        await _context.Images.Received(1).SaveAsync(
            Arg.Is<StoredImage>(image => image.Id == cover && image.UploadedBy == null && image.ContentType == "image/png"),
            Token);
    }

    [Fact]
    public async Task ImportingAgainReplacesOrRemovesTheCover()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var images = new Dictionary<string, byte[]>(sample.Images);
        await Handler(_context).Handle(new ImportContentPackCommand(sample.Pack, images), Token);
        var first = await CoverAsync();

        images["sample-handbook.png"] = images["cave-toad.png"];
        await Handler(_context).Handle(new ImportContentPackCommand(sample.Pack, images), Token);
        var second = await CoverAsync();
        Assert.NotNull(second);
        Assert.NotEqual(first, second);

        var without = JsonNode.Parse(sample.Pack)!;
        foreach (var source in without["manifest"]!["sources"]!.AsArray())
        {
            source!.AsObject().Remove("cover");
        }

        await Handler(_context).Handle(new ImportContentPackCommand(without.ToJsonString(), images), Token);
        Assert.Null(await CoverAsync());

        async Task<ImageId?> CoverAsync() =>
            Assert.Single(await _context.ContentPacks.ListAsync(Token)).Sources.Single(source => source.Id == "sample-book").Cover;
    }

    [Theory]
    [InlineData(null, "the source sample-book: the image sample-handbook.png is missing")]
    [InlineData(new byte[] { 1, 2, 3 }, "the source sample-book: the image sample-handbook.png is invalid")]
    public async Task RejectsACoverThatIsMissingOrNoImage(byte[]? data, string problem)
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var images = new Dictionary<string, byte[]>(sample.Images);
        if (data is null)
        {
            images.Remove("sample-handbook.png");
        }
        else
        {
            images["sample-handbook.png"] = data;
        }

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(
            async () => await Handler(_context).Handle(new ImportContentPackCommand(sample.Pack, images), Token));

        Assert.Contains(problem, Assert.Single(exception.Problems), StringComparison.Ordinal);
        Assert.Empty(_context.Compendium.All);
    }

    [Fact]
    public async Task APackWithoutACoverKeepsItsHashAndIsUnchanged()
    {
        const string pack =
            """{"manifest":{"id":"plain","system":"dnd-2024","version":"1.0.0","schemaVersion":1,"originalLanguage":"en","languages":["en","de"],"sources":[{"id":"plain-book","kind":"book","name":{"en":"Plain"},"license":"proprietary"}]},"entries":[]}""";
        var command = new ImportContentPackCommand(pack, new Dictionary<string, byte[]>());

        await Handler(_context).Handle(command, Token);
        var again = await Handler(_context).Handle(command, Token);

        Assert.Equal(ImportStatus.Unchanged, again.Status);
        Assert.Equal("702f7e4be646a5b6eb306875281e30b43904e0a9e4e5b3f46eaeca703393a72e", Assert.Single(await _context.ContentPacks.ListAsync(Token)).ContentHash);
    }

    [Fact]
    public async Task RejectsAnImageThatIsNoImage()
    {
        var sample = SampleContentPack.Load(SampleContentPack.Dnd);
        var images = new Dictionary<string, byte[]>(sample.Images) { ["cave-toad.png"] = [1, 2, 3] };
        var command = new ImportContentPackCommand(sample.Pack, images);

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Handler(_context).Handle(command, Token));

        Assert.Equal(2, exception.Problems.Count);
        Assert.All(
            exception.Problems, problem => Assert.Contains("the image cave-toad.png is invalid", problem, StringComparison.Ordinal));
    }

    [Fact]
    public async Task AnEntryOfAnotherPackGetsALayerAndIsNamed()
    {
        var other = CompendiumEntryFactory.Layer("other-pack");
        _context.Compendium.Seed(CompendiumEntryFactory.Layered("dnd-2024:spell:ember-dart", other));
        var removed = CompendiumEntryFactory.Layer("other-pack", removedAt: _context.Clock.Now);
        _context.Compendium.Seed(CompendiumEntryFactory.Layered("dnd-2024:rule:sample-rule", removed));
        string[] extended = ["dnd-2024:rule:sample-rule", "dnd-2024:spell:ember-dart"];

        Assert.Equal(extended, (await Prepare(Sample())).Response.ExtendedIds);
        Assert.Same(other, Assert.Single(Entry("dnd-2024:spell:ember-dart").Layers));

        var response = await Import(Sample());

        Assert.Equal((ImportStatus.Imported, 5), (response.Status, response.Added));
        Assert.Equal(extended, response.ExtendedIds);
        Assert.Same(other, Entry("dnd-2024:spell:ember-dart").LayerOf(other.PackId));
        Assert.Equal("Ember Dart", Entry("dnd-2024:spell:ember-dart").LayerOf(SamplePack)!.Name.Texts["en"]);
        Assert.False(Entry("dnd-2024:rule:sample-rule").IsRemoved);

        Assert.Empty((await Import(Sample())).ExtendedIds);
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";
        Assert.Empty((await Import(pack)).ExtendedIds);
    }

    [Theory]
    [InlineData("2025-01", "2014-08", "almanac", "sample-book")]
    [InlineData("2014-08", "2025-01-02", "sample-book", "almanac")]
    [InlineData(null, "2014-08", "sample-book", "almanac")]
    [InlineData(null, null, "sample-book", "almanac")]
    public async Task NamesTheEntriesWhoseRulesDifferFromAnotherBookWithTheNewestAsWinner(
        string? published, string? samplePublished, string shown, string replaced)
    {
        var sample = Sample();
        SetPublished(sample, "sample-book", samplePublished);
        Assert.Empty((await Import(sample)).RuleConflicts);
        _context.Clock.Advance(Duration.FromDays(1));

        var dry = (await Prepare(Almanac(published))).Response;
        Assert.Null(Entry("dnd-2024:monster:cave-toad").LayerOf(ContentPackId.From("almanac-pack")));
        var response = await Import(Almanac(published));

        var conflict = Assert.Single(response.RuleConflicts);
        Assert.Equal(conflict, Assert.Single(dry.RuleConflicts));
        Assert.Equal(("dnd-2024:monster:cave-toad", shown, replaced), (conflict.EntryId, conflict.ShownSource, conflict.ReplacedSource));
        Assert.Equal("Cave Toad", conflict.Name);
        Assert.Equal(
            $"https://lorewyrm.example/compendium/entries/dnd-2024%3Amonster%3Acave-toad?version={shown}", conflict.ShownUrl);
        Assert.EndsWith($"?version={replaced}", conflict.ReplacedUrl, StringComparison.Ordinal);
        Assert.Empty((await Import(Almanac(published))).RuleConflicts);
    }

    [Fact]
    public async Task ARetiredPackDoesNotDateTheBookOfTheOneThatReplacesIt()
    {
        var sample = Sample();
        SetPublished(sample, "sample-book", "2030-01");
        await Import(sample);
        var retired = (await _context.ContentPacks.FindByIdAsync(ContentPackId.From("dnd-2024-sample"), Token))!.Retire(_context.Clock.Now);
        await _context.ContentPacks.SaveAsync(retired, Token);
        await Import(SecondPack());

        var conflict = Assert.Single((await Import(Almanac("2025-01"))).RuleConflicts);

        Assert.Equal(("almanac", "sample-book"), (conflict.ShownSource, conflict.ReplacedSource));
    }

    [Theory]
    [InlineData("2025-02-30")]
    [InlineData("2025-13")]
    [InlineData("2025")]
    public async Task RejectsAnImpossiblePublicationDate(string published)
    {
        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(Almanac(published)));

        Assert.Contains(exception.Problems, problem => problem.Contains("published", StringComparison.Ordinal));
    }

    [Fact]
    public async Task KeepsThePublicationDateOfASource()
    {
        await Import(Almanac("2025-01"));

        var pack = Assert.Single(await _context.ContentPacks.ListAsync(Token));
        Assert.Equal("2025-01", pack.FindSource("almanac")!.Published?.Value);
        Assert.Null(pack.FindSource("sample-srd")!.Published);
    }

    [Fact]
    public async Task AnEntryIsRemovedWhenEveryPackHasLeftItOut()
    {
        await Import(Sample());
        await Import(SecondPack());
        var first = Sample();
        first["entries"]!.AsArray().RemoveAt(4);
        var second = SecondPack();
        second["entries"]!.AsArray().RemoveAt(4);

        Assert.Equal(1, (await Import(first)).Removed);
        Assert.False(Entry("dnd-2024:rule:sample-rule").IsRemoved);
        Assert.Equal("second-pack", Entry("dnd-2024:rule:sample-rule").MainLayer.PackId.Value);

        Assert.Equal(1, (await Import(second)).Removed);
        Assert.True(Entry("dnd-2024:rule:sample-rule").IsRemoved);
    }

    [Fact]
    public async Task ApplyingKeepsALayerThatWasWrittenAfterTheCheck()
    {
        var import = await Prepare(Sample());
        var other = CompendiumEntryFactory.Layer("other-pack");
        _context.Compendium.Seed(CompendiumEntryFactory.Layered("dnd-2024:spell:ember-dart", other));

        await _context.ContentPackImporter.ApplyAsync(import, Token);

        Assert.Same(other, Entry("dnd-2024:spell:ember-dart").LayerOf(other.PackId));
        Assert.NotNull(Entry("dnd-2024:spell:ember-dart").LayerOf(SamplePack));
    }

    [Fact]
    public async Task EveryLayerKeepsTheDateOfTheFirstImportOfItsPack()
    {
        var first = _context.Clock.Now;
        await Import(Sample());
        _context.Clock.Advance(Duration.FromDays(1));
        var pack = Sample();
        pack["manifest"]!["version"] = "1.1.0";
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";
        pack["entries"]![1]!["id"] = "dnd-2024:spell:late-veil";

        await Import(pack);

        Assert.All(_context.Compendium.All, entry => Assert.Equal(first, entry.MainLayer.FirstImportedAt));
        var installed = Assert.Single(await _context.ContentPacks.ListAsync(Token));
        Assert.Equal((first, first + Duration.FromDays(1)), (installed.FirstImportedAt, installed.ImportedAt));
    }

    [Fact]
    public async Task APackThatMovesIntoThePluginIsWrittenAgainWithItsNewOrigin()
    {
        await Import(OnlySrd());
        Assert.Equal(PackOrigin.ContentPack, Entry("dnd-2024:spell:ember-dart").MainLayer.Origin);

        var import = await _context.ContentPackImporter.PrepareAsync(
            Command(OnlySrd()), new PluginPackRules(SampleContentPack.Dnd, null), Token);
        await _context.ContentPackImporter.ApplyAsync(import, Token);

        Assert.Equal((ImportStatus.Updated, 5), (import.Response.Status, import.Response.Changed));
        Assert.All(_context.Compendium.All, entry => Assert.Equal(PackOrigin.Plugin, entry.MainLayer.Origin));
        Assert.Equal(PackOrigin.Plugin, Assert.Single(await _context.ContentPacks.ListAsync(Token)).Origin);
    }

    [Fact]
    public async Task AnUpdateTouchesOnlyTheLayerOfItsPack()
    {
        await Import(Sample());
        var other = CompendiumEntryFactory.SrdLayer();
        foreach (var id in new[] { "dnd-2024:spell:ember-dart", "dnd-2024:rule:sample-rule" })
        {
            _context.Compendium.Seed(Entry(id).WithLayer(other));
        }

        var pack = Sample();
        pack["entries"]!.AsArray().RemoveAt(4);
        pack["entries"]![0]!["name"]!["de"] = "Glutgeschoss";
        await Import(pack);
        Assert.Same(other, Entry("dnd-2024:spell:ember-dart").LayerOf(other.PackId));
        Assert.Equal("Glutgeschoss", Entry("dnd-2024:spell:ember-dart").LayerOf(SamplePack)!.Name.Texts["de"]);
        pack["entries"]!.AsArray().RemoveAt(0);
        await Import(pack);

        foreach (var id in new[] { "dnd-2024:spell:ember-dart", "dnd-2024:rule:sample-rule" })
        {
            var entry = Entry(id);
            Assert.False(entry.IsRemoved);
            Assert.Same(other, entry.LayerOf(other.PackId));
            Assert.True(entry.LayerOf(SamplePack)!.IsRemoved);
        }
    }

    [Fact]
    public async Task ReadsFacetsFromTheDeclaredDataValues()
    {
        await Import(Sample());

        Assert.Equal(
            [new EntryFacet("level", "0"), new EntryFacet("school", "evocation")], Entry("dnd-2024:spell:ember-dart").MainLayer.Facets);
        Assert.Equal([new EntryFacet("cr", "1/4")], Entry("dnd-2024:monster:cave-toad").MainLayer.Facets);
        var pack = Assert.Single(await _context.ContentPacks.ListAsync(Token));
        Assert.Equal(["level", "school", "cr"], pack.Facets.Select(facet => facet.Key));
    }

    [Fact]
    public async Task AListOfValuesIsSeveralFacetsAndAnObjectIsRejected()
    {
        var pack = Sample();
        pack["entries"]![0]!["data"]!["school"] = new JsonArray("evocation", "illusion");
        await Import(pack);
        Assert.Equal(["0", "evocation", "illusion"], Entry("dnd-2024:spell:ember-dart").MainLayer.Facets.Select(facet => facet.Value));

        pack["entries"]![0]!["data"]!["school"] = new JsonObject { ["name"] = "evocation" };
        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Contains("data.school is a facet", Assert.Single(exception.Problems), StringComparison.Ordinal);
    }

    [Fact]
    public async Task APackWithoutFacetsGetsTheValuesOfThePlugin()
    {
        _context.Has(Plugin("1.0.0", pack: FacetPack(Facet("spell", "school", "School"), Facet("spell", "level", "Level"))));

        await Import(WithoutFacets());

        Assert.Equal(
            [new EntryFacet("school", "evocation"), new EntryFacet("level", "0")], Entry("dnd-2024:spell:ember-dart").MainLayer.Facets);
        Assert.Empty(Assert.Single(await _context.ContentPacks.ListAsync(Token)).Facets);
        Assert.Equal(ImportStatus.Unchanged, (await Import(WithoutFacets())).Status);
    }

    [Fact]
    public async Task AnObjectIsIgnoredAtAKeyThatOnlyThePluginDeclaresAndRejectedAtOneThePackDeclares()
    {
        _context.Has(Plugin("1.0.0", pack: FacetPack(Facet("spell", "school", "School"), Facet("spell", "level", "Level"))));
        var (declaring, silent) = (Sample(), WithoutFacets());
        foreach (var pack in new[] { declaring, silent })
        {
            pack["entries"]![0]!["data"]!["school"] = new JsonObject { ["name"] = "evocation" };
        }

        await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(declaring));
        await Import(silent);

        Assert.Equal([new EntryFacet("level", "0")], Entry("dnd-2024:spell:ember-dart").MainLayer.Facets);
    }

    [Fact]
    public async Task ANewVersionWritesEntriesOfWhichOnlyTheFacetValuesDiffer()
    {
        await Import(WithoutFacets());
        var hash = Entry("dnd-2024:spell:ember-dart").MainLayer.ContentHash;
        _context.Has(Plugin("1.0.0", pack: FacetPack(Facet("spell", "school", "School"))));
        var pack = WithoutFacets();
        pack["manifest"]!["version"] = "1.1.0";

        var response = await Import(pack);

        Assert.Equal((2, 3), (response.Changed, response.Unchanged));
        var layer = Entry("dnd-2024:spell:ember-dart").MainLayer;
        Assert.Equal([new EntryFacet("school", "evocation")], layer.Facets);
        Assert.Equal(hash, layer.ContentHash);
    }

    [Fact]
    public async Task ImportsTheSectionsOfTheBooksInReadingOrder()
    {
        var response = await Import(Sample());

        Assert.Equal((5, 0), (response.SectionsChanged, response.SectionsRemoved));
        Assert.Equal(
            ["magic:casting", "magic:schools", "creatures:deep-caves"],
            BookSections().OrderBy(section => section.Position).Select(section => $"{section.Id.Chapter}:{section.Id.Section}"));
        var caves = Section("creatures:deep-caves");
        Assert.Equal((SourceKind.Book, 40, "Kreaturen"), (caves.Kind, caves.Page, caves.ChapterTitle.Texts["de"]));
        Assert.Equal("cave-toad.png", Assert.Single(caves.Images).File);
        Assert.Equal(Entry("dnd-2024:monster:cave-toad").MainLayer.Image!.ImageId, caves.Images[0].ImageId);
    }

    [Fact]
    public async Task ANewVersionWritesChangedSectionsAndDeletesDroppedOnes()
    {
        await Import(Sample());
        var saved = _context.BookContent.SavedCount;
        var pack = Sample();
        var magic = pack["books"]![1]!["chapters"]![0]!["sections"]!.AsArray();
        magic[0]!["text"]!["en"] = "Rewritten.";
        pack["books"]![1]!["chapters"]!.AsArray().RemoveAt(1);
        magic[0]!["text"]!["de"] = "Neu geschrieben.";

        var response = await Import(pack);

        Assert.Equal((ImportStatus.Updated, 1, 1), (response.Status, response.SectionsChanged, response.SectionsRemoved));
        Assert.Equal(saved + 1, _context.BookContent.SavedCount);
        Assert.Equal(["casting", "schools"], BookSections().Select(section => section.Id.Section).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task APackCanBringOnlyABook()
    {
        var pack = Sample();
        pack["entries"] = new JsonArray();

        var response = await Import(pack);

        Assert.Equal((ImportStatus.Imported, 0, 5), (response.Status, response.Added, response.SectionsChanged));
    }

    [Fact]
    public async Task TwoPacksBringChaptersOfTheSameSource()
    {
        await Import(Sample());
        var before = SectionsOf("dnd-2024-sample");

        var imported = await Import(SecondPack());

        Assert.Equal((ImportStatus.Imported, 5, 0), (imported.Status, imported.SectionsChanged, imported.SectionsRemoved));
        Assert.Equal(before, SectionsOf("dnd-2024-sample"));
        Assert.Equal(before.Select(section => section.Id), SectionsOf("second-pack").Select(section => section.Id));

        var second = SecondPack();
        second["books"]![1]!["chapters"]![0]!["sections"]![0]!["text"] =
            new JsonObject { ["en"] = "Rewritten.", ["de"] = "Neu geschrieben." };
        second["books"]![1]!["chapters"]!.AsArray().RemoveAt(1);
        var updated = await Import(second);

        Assert.Equal((1, 1), (updated.SectionsChanged, updated.SectionsRemoved));
        Assert.Equal(before, SectionsOf("dnd-2024-sample"));
        Assert.Equal(before.Length - 1, SectionsOf("second-pack").Length);
    }

    [Theory]
    [InlineData("books/1/source", "unknown-book", "the source unknown-book is not declared")]
    [InlineData("books/1/source", "sample-srd", "the book is in the pack twice")]
    [InlineData("books/1/chapters/1/id", "magic", "duplicate chapter")]
    [InlineData("books/1/chapters/0/sections/1/id", "casting", "duplicate section")]
    [InlineData("books/1/chapters/0/sections/0/text/en", "![Map](images/missing.png)", "the image missing.png is missing")]
    [InlineData("books/1/chapters/0/sections/0/text/en", "![Map](https://example.com/map.png)", "must be a file in images/")]
    [InlineData("books/1/chapters/0/sections/0/text/en", "[Gone](section:magic/gone)", "links to no section of the book")]
    [InlineData("books/1/chapters/0/sections/0/text/en", "[Dart](entry:ember-dart)", "is no link to a compendium entry")]
    [InlineData("books/1/chapters/0/sections/0/text/de", null, "the text has no 'de' text")]
    [InlineData("books/1/chapters/0/sections/0/title/de", null, "the title has no 'de' text")]
    [InlineData("manifest/facets/1/key", "level", "the facet spell.level is declared twice")]
    public async Task RejectsBrokenBooksAndFacets(string path, string? value, string problem)
    {
        var pack = Sample();
        var parts = path.Split('/');
        var parent = parts[..^1].Aggregate((JsonNode)pack, (node, part) => int.TryParse(part, out var index) ? node[index]! : node[part]!);
        if (value is null)
        {
            parent.AsObject().Remove(parts[^1]);
        }
        else
        {
            parent[parts[^1]] = value;
        }

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Contains(exception.Problems, candidate => candidate.Contains(problem, StringComparison.Ordinal));
        Assert.Empty(_context.BookContent.All);
    }

    [Theory]
    [InlineData("open-flame", "offene-fl%C3%A4mme", null)]
    [InlineData("open-flame", "open-flame", "#open-flame links to no heading of the 'de' text of the section")]
    [InlineData("gone", "offene-flämme", "#gone links to no heading of the 'en' text of the section")]
    [InlineData("", "offene-flämme", "# links to no heading of the 'en' text of the section")]
    public async Task ChecksTheHeadingOfASectionLinkInTheLanguageOfTheLink(
        string en, string de, string? problem)
    {
        var pack = Sample();
        var magic = pack["books"]![1]!["chapters"]![0]!["sections"]!.AsArray();
        magic[0]!["text"]!["en"] = $"[Schools](section:magic/schools#{en})";
        magic[0]!["text"]!["de"] = $"[Schulen](section:magic/schools#{de})";
        magic[1]!["text"]!["en"] = "## Open flame";
        magic[1]!["text"]!["de"] = "## Offene Flämme";

        if (problem is null)
        {
            Assert.Equal(5, (await Import(pack)).SectionsChanged);
            return;
        }

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));
        Assert.Contains($"sample-book:magic/casting: section:magic/schools{problem}", exception.Problems);
    }

    [Fact]
    public async Task ChecksAHeadingAgainstTheOriginalLanguageWhenTheTargetIsUntranslated()
    {
        var pack = Sample();
        var magic = pack["books"]![1]!["chapters"]![0]!["sections"]!.AsArray();
        magic[0]!["text"] = new JsonObject
        {
            ["en"] = "Schools.",
            ["de"] = "[Schulen](section:magic/schools#open-flame) [Nichts](section:magic/schools#gone)",
        };
        magic[1]!["text"] = new JsonObject { ["en"] = "## Open flame" };
        magic[1]!["untranslated"] = new JsonArray("de");

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Equal(
            ["sample-book:magic/casting: section:magic/schools#gone links to no heading of the 'en' text of the section"],
            exception.Problems);
    }

    [Fact]
    public async Task KeepsTheNamesAPackGivesValues()
    {
        var pack = Sample();
        pack["manifest"]!["values"] = JsonNode.Parse(
            """{"lantern.charges":{"label":{"en":"Lantern charges","de":"Laternenladungen"}}}""");

        await Import(pack);

        var value = Assert.Single(Assert.Single(await _context.ContentPacks.ListAsync(Token)).Values);
        Assert.Equal(("lantern.charges", "Laternenladungen"), (value.Key, value.Label.Texts["de"]));
    }

    [Theory]
    [InlineData("""{"en":"Lantern charges"}""")]
    [InlineData("""{"en":"Lantern charges","de":" "}""")]
    public async Task RejectsANameOfAValueWithoutALanguageOfThePack(string label)
    {
        var pack = Sample();
        pack["manifest"]!["values"] = JsonNode.Parse($$$"""{"lanternCharges":{"label":{{{label}}}}}""");

        var exception = await Assert.ThrowsAsync<ContentPackRejectedException>(async () => await Import(pack));

        Assert.Equal(["the value lanternCharges: the name has no 'de' text"], exception.Problems);
    }

    private IEnumerable<BookSection> BookSections() =>
        _context.BookContent.All.Where(section => section.Id.BookId.Source == "sample-book");

    private BookSection Section(string path) => BookSections().Single(section => section.Id.Value.EndsWith(path, StringComparison.Ordinal));

    private CompendiumEntry Entry(string id) => _context.Compendium.All.Single(entry => entry.Id.Value == id);

    private static JsonNode Sample() => JsonNode.Parse(SampleContentPack.Load(SampleContentPack.Dnd).Pack)!;

    private static JsonNode WithoutFacets()
    {
        var pack = Sample();
        pack["manifest"]!.AsObject().Remove("facets");
        return pack;
    }

    private static JsonNode Almanac(string? published)
    {
        var pack = JsonNode.Parse(Sample().ToJsonString().Replace("sample-book", "almanac", StringComparison.Ordinal))!;
        pack["manifest"]!["id"] = "almanac-pack";
        SetPublished(pack, "almanac", published);
        pack.AsObject().Remove("books");
        var entries = pack["entries"]!.AsArray();
        var toad = entries.Single(entry => (string?)entry!["id"] == "dnd-2024:monster:cave-toad")!;
        toad.AsObject().Remove("image");
        toad["data"]!["bonus"] = 7;
        entries[0]!["description"]!["en"] = "Reworded.";
        return pack;
    }

    private static void SetPublished(JsonNode pack, string source, string? published)
    {
        if (published is not null)
        {
            pack["manifest"]!["sources"]!.AsArray().Single(candidate => (string?)candidate!["id"] == source)!["published"] = published;
        }
    }

    private static JsonNode SecondPack()
    {
        var pack = Sample();
        pack["manifest"]!["id"] = "second-pack";
        return pack;
    }

    private (string Id, string Hash)[] SectionsOf(string pack) =>
    [
        .. _context.BookContent.All.Where(section => section.PackId.Value == pack)
            .Select(section => (section.Id.Value, section.ContentHash))
            .Order(),
    ];

    private static JsonNode OnlySrd()
    {
        var pack = Sample();
        pack["manifest"]!["sources"]![1]!["kind"] = "srd";
        return pack;
    }

    private static ImportContentPackCommand Command(JsonNode pack) =>
        new(pack.ToJsonString(), SampleContentPack.Load(SampleContentPack.Dnd).Images);

    private async Task<ImportContentPackResponse> Import(JsonNode pack) => await Handler(_context).Handle(Command(pack), Token);

    private Task<ContentPackImport> Prepare(JsonNode pack) =>
        _context.ContentPackImporter.PrepareAsync(Command(pack), rules: null, Token);

    private static ImportContentPackCommandHandler Handler(HandlerContext context) =>
        new(context.ContentPackImporter, context.WriteLock, context.MigrationRuns);
}
