using DmTool.Application.Authorization;
using DmTool.Application.Cleanup;
using DmTool.Application.Compendium.Commands.RestoreContentPack;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using Microsoft.Extensions.Logging;
using NodaTime;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Cleanup;

public sealed class DeleteRemovedContentTests
{
    private const string Lamp = "dnd-2024:item:lamp";
    private const string Wick = "dnd-2024:item:wick";
    private const string Lantern = "dnd-2024:item:lantern";
    private const string Pack = ContentPackFactory.Sample;
    private const string Second = "second-pack";

    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly ContentPackId PackId = ContentPackId.From(Pack);

    private readonly CleanupScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private HandlerContext Context => _scenario.Context;

    [Fact]
    public async Task OnlyAdministratorsDeleteAndUndo()
    {
        Seed(Lamp, Removed());
        var cleanup = await _scenario.DeleteEntryAsync(Lamp);
        Seed(Wick, Removed());
        Context.CurrentUser.IsAdministrator.Returns(false);
        Context.CurrentUser.IsPackagePublisher.Returns(true);

        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.DeleteEntryAsync(Wick));
        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.UndoAsync(cleanup.CleanupId));

        Assert.NotNull(_scenario.Entry(Wick));
        Assert.Null(_scenario.Entry(Lamp));
    }

    [Fact]
    public async Task WhatTakingAMigrationBackWouldRestoreIsInUseUntilItHasAReplacement()
    {
        Seed(Lamp, Removed());
        Seed(Lantern, Layer());
        var statblock = _scenario.Migrations.Statblock();
        await Context.MigrationRunRepository.SaveItemAsync(
            MigrationItem.Migrated(
                MigrationRunId.New(), StatblockBackup.Of(statblock) with { Data = $$"""{"carries":"{{Lamp}}"}""" }, statblock),
            Token);

        Assert.Equal(1, Assert.Single((await _scenario.ListAsync()).Entries).References.Statblocks);
        Assert.Equal(1, (await _scenario.DeleteEntryAsync(Lamp)).Kept);

        await _scenario.ReplaceAsync(Lamp, Lantern);

        Assert.Equal(1, (await _scenario.DeleteEntryAsync(Lamp)).Deleted);
    }

    [Fact]
    public async Task ABackupNeverKeepsALayerOfAnActiveEntry()
    {
        Seed(Lamp, Layer(), Layer(Second, removedAt: Now));
        var statblock = _scenario.Migrations.Statblock();
        await Context.MigrationRunRepository.SaveItemAsync(
            MigrationItem.Migrated(
                MigrationRunId.New(), StatblockBackup.Of(statblock) with { Data = $$"""{"carries":"{{Lamp}}"}""" }, statblock),
            Token);

        Assert.Equal(1, (await _scenario.DeleteAsync(new ContentToDelete(Lamp, Second))).Deleted);
    }

    [Fact]
    public async Task DeletesAnUnusedEntryLogsItAndBringsItBack()
    {
        var entry = Seed(Lamp, Removed());
        Assert.False(Assert.Single((await _scenario.ListAsync()).Entries).IsUsed);

        var cleanup = await _scenario.DeleteEntryAsync(Lamp);

        Assert.Equal((1, 0), (cleanup.Deleted, cleanup.Kept));
        Assert.Null(_scenario.Entry(Lamp));
        Assert.Equal(
            (LogLevel.Information,
                $"The compendium entry {Lamp} was deleted by {Context.SignedIn.Value} in the cleanup {cleanup.CleanupId}."),
            Assert.Single(_scenario.ContentLog.Entries));

        await _scenario.UndoAsync(cleanup.CleanupId);

        Assert.Equal(entry.Layers, _scenario.Entry(Lamp)!.Layers);
        Assert.Equal(
            (LogLevel.Information, $"The cleanup {cleanup.CleanupId} was undone by {Context.SignedIn.Value}."),
            Assert.Single(_scenario.UndoLog.Entries));
        await Assert.ThrowsAsync<InvalidInputException>(() => _scenario.UndoAsync(cleanup.CleanupId));
    }

    [Fact]
    public async Task DeletesWhatIsUnusedAndKeepsWhatAnObjectUses()
    {
        Seed(Lamp, Removed());
        Seed(Wick, Removed());
        Uses(Lamp);

        var cleanup = await _scenario.DeleteAsync(
            new ContentToDelete(Lamp, null), new ContentToDelete(Wick, null), new ContentToDelete(Wick, null),
            new ContentToDelete(Lantern, null));

        Assert.Equal((1, 1), (cleanup.Deleted, cleanup.Kept));
        Assert.NotNull(_scenario.Entry(Lamp));
        Assert.Null(_scenario.Entry(Wick));
    }

    [Fact]
    public async Task NothingDeletedHasNothingToUndo()
    {
        Seed(Lamp, Layer());

        var cleanup = await _scenario.DeleteEntryAsync(Lamp);

        Assert.Equal(new CleanupResponse(null, 0, 0), cleanup);
        Assert.NotNull(_scenario.Entry(Lamp));
        Assert.Empty(Context.CleanupJournal.Items);
        await Assert.ThrowsAsync<InvalidInputException>(() => _scenario.DeleteAsync(new ContentToDelete(null, null)));
    }

    [Fact]
    public async Task AnEntryUsedUnderAFormerIdIsKept()
    {
        Seed(Lamp, Removed() with { Replaces = [CompendiumEntryId.From(Lantern)] });
        Uses(Lantern);

        Assert.Equal((0, 1), Counts(await _scenario.DeleteEntryAsync(Lamp)));
        Assert.Equal(1, Assert.Single((await _scenario.ListAsync()).Entries).References.Total);
    }

    [Theory]
    [InlineData("description")]
    [InlineData("data")]
    public async Task AnEntryThatAnActiveEntryLinksToIsKept(string place)
    {
        Seed(Lamp, Removed());
        Seed(Wick, place == "data"
            ? Layer(data: $$"""{"needs":"{{Lamp}}"}""")
            : Layer(description: Text($"See [lamp](entry:{Lamp}).")));

        var row = Assert.Single((await _scenario.ListAsync()).Entries);
        var detail = await _scenario.ReferencesAsync(Lamp);

        Assert.Equal((true, 1), (row.IsUsed, row.References.Compendium));
        Assert.Equal(
            (Application.Compendium.ReferencingContentKind.Entry, Wick),
            (Assert.Single(detail!.Content).Kind, detail.Content[0].TargetId));
        Assert.Equal((0, 1), Counts(await _scenario.DeleteEntryAsync(Lamp)));
    }

    [Fact]
    public async Task ABookSectionAndARulePluginKeepTheEntriesTheyLinkTo()
    {
        Seed(Lamp, Removed());
        Seed(Wick, Removed());
        await Context.BookContent.SaveAsync([Section($"[lamp](entry:{Lamp})")], Token);
        Context.Has(Plugin("2.0.0", pack: $$"""{"entries":[{"id":"dnd-2024:class:keeper","gear":["{{Wick}}"]}]}"""));

        Assert.Equal((0, 2), Counts(await _scenario.DeleteAsync(new ContentToDelete(Lamp, null), new ContentToDelete(Wick, null))));
        Assert.Equal(
            Application.Compendium.ReferencingContentKind.BookSection,
            Assert.Single((await _scenario.ReferencesAsync(Lamp))!.Content).Kind);
        Assert.Equal("dnd-2024@2.0.0", Assert.Single((await _scenario.ReferencesAsync(Wick))!.Content).TargetId);
    }

    [Fact]
    public async Task ARulePluginThatReplacesAnEntryOrHasItItselfDoesNotUseIt()
    {
        Seed(Lamp, Removed());
        Seed(Wick, Removed());
        Context.Has(Plugin(
            "2.0.0",
            pack: $$"""{"entries":[{"id":"{{Lantern}}","replaces":["{{Lamp}}"],"near":"{{Lamp}}"},{"id":"{{Wick}}","near":"{{Wick}}"}]}"""));

        Assert.Equal((2, 0), Counts(await _scenario.DeleteAsync(new ContentToDelete(Lamp, null), new ContentToDelete(Wick, null))));
    }

    [Fact]
    public async Task RemovedEntriesThatOnlyLinkToEachOtherAreUnused()
    {
        Seed(Lamp, Removed() with { Description = Text($"[wick](entry:{Wick})") });
        Seed(Wick, Removed() with { Description = Text($"[lamp](entry:{Lamp})") });

        Assert.Equal((2, 0), Counts(await _scenario.DeleteAsync(new ContentToDelete(Lamp, null), new ContentToDelete(Wick, null))));
    }

    [Fact]
    public async Task ARemovedEntryInUseKeepsTheEntriesItLinksTo()
    {
        Seed(Lamp, Removed() with { Description = Text($"[wick](entry:{Wick})") });
        Seed(Wick, Removed() with { Description = Text($"[lantern](entry:{Lantern})") });
        Seed(Lantern, Removed());
        Uses(Lamp);

        Assert.All((await _scenario.ListAsync()).Entries, row => Assert.True(row.IsUsed));
        Assert.Equal((0, 1), Counts(await _scenario.DeleteEntryAsync(Lantern)));
    }

    [Fact]
    public async Task ALayerIsDeletedOnItsOwnAndComesBack()
    {
        var entry = Seed(Lamp, Layer(), Layer(Second, removedAt: Now));

        var cleanup = await _scenario.DeleteAsync(new ContentToDelete(Lamp, Second), new ContentToDelete(Lamp, Pack));

        Assert.Equal((1, 0), Counts(cleanup));
        Assert.Equal(PackId, Assert.Single(_scenario.Entry(Lamp)!.Layers).PackId);
        Assert.Contains(Second, Assert.Single(_scenario.ContentLog.Entries).Message, StringComparison.Ordinal);

        await _scenario.UndoAsync(cleanup.CleanupId);
        Assert.Equal(entry.Layers, _scenario.Entry(Lamp)!.Layers);
    }

    [Fact]
    public async Task UndoNeverOverwritesALayerThatWasUploadedAgain()
    {
        Seed(Lamp, Removed());
        var cleanup = await _scenario.DeleteEntryAsync(Lamp);
        var uploaded = Seed(Lamp, Layer(hash: "new"));

        await _scenario.UndoAsync(cleanup.CleanupId);

        Assert.Equal(uploaded.Layers, _scenario.Entry(Lamp)!.Layers);
    }

    [Fact]
    public async Task ARetiredPackIsDeletedWithItsEntriesAndSectionsAndComesBack()
    {
        await RetiredPack(Lamp, Wick);

        var cleanup = await _scenario.DeleteAsync(new ContentToDelete(null, Pack));

        Assert.Equal((1, 0), Counts(cleanup));
        Assert.Empty(Context.Compendium.All);
        Assert.Empty(Context.BookContent.All);
        Assert.Null(await Context.ContentPacks.FindByIdAsync(PackId, Token));
        Assert.Contains(_scenario.ContentLog.Entries, line => line.Message.StartsWith($"The content pack {Pack} ", StringComparison.Ordinal));

        await _scenario.UndoAsync(cleanup.CleanupId);

        Assert.Equal(2, Context.Compendium.All.Count);
        Assert.Single(await Context.BookContent.ListRetiredAsync(PackId, Token));
        await RestorePack();
        Assert.All(Context.Compendium.All, entry => Assert.False(entry.IsRemoved));
    }

    [Fact]
    public async Task ARetiredPackWithAUsedEntryIsKept()
    {
        await RetiredPack(Lamp, Wick);
        Uses(Wick);

        Assert.Equal((0, 1), Counts(await _scenario.DeleteAsync(new ContentToDelete(null, Pack))));
        Assert.Equal(2, Context.Compendium.All.Count);
    }

    [Fact]
    public async Task ARetiredPackIsUnusedWhenAnActivePackStillHasEveryUsedEntry()
    {
        await RetiredPack();
        Seed(Lamp, Layer() with { RetiredAt = Now }, Layer(Second));
        Uses(Lamp);

        var row = Assert.Single((await _scenario.ListAsync()).Packs);
        Assert.Equal((false, 0), (row.IsUsed, row.References.Total));
        Assert.Empty((await _scenario.ReferencesAsync(packId: Pack))!.References);

        Assert.Equal((1, 0), Counts(await _scenario.DeleteAsync(new ContentToDelete(null, Pack))));
        Assert.Equal(Second, Assert.Single(_scenario.Entry(Lamp)!.Layers).PackId.Value);
    }

    [Fact]
    public async Task ARemovedLayerIsUnusedWhileAnotherLayerBringsItsEntry()
    {
        Seed(Lamp, Layer(), Layer(Second, removedAt: Now));
        Uses(Lamp);

        Assert.False(Assert.Single((await _scenario.ListAsync()).Layers).IsUsed);
        Assert.Equal((1, 0), Counts(await _scenario.DeleteAsync(new ContentToDelete(Lamp, Second))));
    }

    [Fact]
    public async Task ARetiredPackShowsOnlyTheUsedEntriesNoActivePackHasAndIsDeletedOnceTheyAreReplaced()
    {
        await RetiredPack(Wick);
        Seed(Lamp, Layer() with { RetiredAt = Now }, Layer(Second));
        Seed(Lantern, Layer(Second));
        Uses(Lamp);
        Uses(Wick);

        var detail = (await _scenario.ReferencesAsync(packId: Pack))!;
        Assert.True(detail.IsUsed);
        Assert.Equal(Wick, Assert.Single(Assert.Single(detail.References).Entries).Id);
        Assert.Equal((0, 1), Counts(await _scenario.DeleteAsync(new ContentToDelete(null, Pack))));

        await _scenario.ReplaceAsync(Wick, Lantern);
        await _scenario.Migrations.WorkAsync();

        Assert.Equal((1, 0), Counts(await _scenario.DeleteAsync(new ContentToDelete(null, Pack))));
        Assert.Null(_scenario.Entry(Wick));
    }

    [Fact]
    public async Task ARetiredPackThatLostAnEntryCannotBeRestoredUntilTheUndo()
    {
        await RetiredPack(Lamp, Wick);

        var first = await _scenario.DeleteEntryAsync(Lamp);
        Context.Clock.Advance(Duration.FromMinutes(1));
        var second = await _scenario.DeleteEntryAsync(Wick);

        await Assert.ThrowsAsync<DomainException>(RestorePack);
        await _scenario.UndoAsync(first.CleanupId);
        await Assert.ThrowsAsync<DomainException>(RestorePack);
        await _scenario.UndoAsync(second.CleanupId);
        Assert.Equal(2, Context.Compendium.All.Count);
        Assert.NotNull((await Context.ContentPacks.FindByIdAsync(PackId, Token))!.Retirement!.CleanedUpAt);
    }

    [Fact]
    public async Task UndoOfTheOnlyDeletionMakesARetiredPackRestorable()
    {
        await RetiredPack(Lamp, Wick);

        await _scenario.UndoAsync((await _scenario.DeleteEntryAsync(Lamp)).CleanupId);
        await RestorePack();

        Assert.All(Context.Compendium.All, entry => Assert.False(entry.IsRemoved));
    }

    [Fact]
    public async Task UndoAddsNothingToAPackThatIsActiveAgain()
    {
        var pack = await RetiredPack(Lamp, Wick);
        var cleanup = await _scenario.DeleteAsync(new ContentToDelete(null, Pack));
        await Context.ContentPacks.SaveAsync(ContentPackFactory.Pack("2.0.0"), Token);

        await _scenario.UndoAsync(cleanup.CleanupId);

        Assert.True(pack.IsRetired);
        Assert.Empty(Context.Compendium.All);
        Assert.Empty(Context.BookContent.All);
        Assert.Equal("2.0.0", (await Context.ContentPacks.FindByIdAsync(PackId, Token))!.Version);
    }

    [Fact]
    public async Task ADeletedEntryStillLeadsFromTheIdsItReplaced()
    {
        Seed(Wick, Removed() with { Replaces = [CompendiumEntryId.From(Lantern)] });
        Seed(Lamp, Layer() with { Replaces = [CompendiumEntryId.From(Wick)] });

        await _scenario.DeleteEntryAsync(Wick);

        var replacements = await Context.EntryReplacementCatalog.LoadAsync(RuleSystemCatalog.DnD2024, plugin: null, Token);
        Assert.Equal(Lamp, replacements.Resolve(CompendiumEntryId.From(Lantern)).Value);
    }

    [Fact]
    public async Task UndoEndsAfterHalfAnHour()
    {
        Seed(Lamp, Removed());
        var cleanup = await _scenario.DeleteEntryAsync(Lamp);
        Context.Clock.Advance(JournaledCleanup.UndoPeriod);

        await Assert.ThrowsAsync<InvalidInputException>(() => _scenario.UndoAsync(cleanup.CleanupId));

        Assert.Null(_scenario.Entry(Lamp));
    }

    private static (int Deleted, int Kept) Counts(CleanupResponse cleanup) => (cleanup.Deleted, cleanup.Kept);

    private static EntryLayer Removed() => Layer(removedAt: Now);

    private CompendiumEntry Seed(string id, params EntryLayer[] layers) => Context.Compendium.Seed(Layered(id, layers));

    private void Uses(string entryId) =>
        Context.Statblocks.AddAsync(
            new Statblock(
                StatblockId.New(), _scenario.Migrations.Campaign.Id, "Guard", "{}", PluginVersion.From("1.0.0"),
                $"[it](entry:{entryId})", @base: null, copiedFromEntryId: null, "guard", Now, Now, deletedAt: null),
            Token);

    private async Task<ContentPack> RetiredPack(params string[] entryIds)
    {
        foreach (var id in entryIds)
        {
            Seed(id, Layer() with { RetiredAt = Now });
        }

        await Context.BookContent.SaveAsync([Section("Text.")], Token);
        await Context.BookContent.SetRetiredAsync(PackId, Now, Token);
        var pack = ContentPackFactory.Pack("1.0.0").Retire(Now);
        await Context.ContentPacks.SaveAsync(pack, Token);
        return pack;
    }

    private async Task RestorePack() =>
        await new RestoreContentPackCommandHandler(Context.ContentPackRetirements, Context.Policy)
            .Handle(new RestoreContentPackCommand(Pack), Token);

    private static BookSection Section(string text) =>
        new(
            BookSectionId.From("dnd-2024:sample-book:basics:intro"), PackId, SourceKind.Book, 0, Text("Intro"), Text("Intro"), Text(text),
            page: 1, [], "en", [], "hash");
}
