using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Commands.RetireContentPack;
using DmTool.Application.Compendium.Queries.GetCompendiumReferences;
using DmTool.Application.Compendium.Queries.ListRemovedCompendium;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Migrations;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Compendium;

public sealed class CompendiumReferencesTests : IAsyncLifetime
{
    private const string Sample = SampleContentPack.Dnd;
    private const string Second = "dnd-2024-second";
    private const string Removed = ReferencingAggregates.Old;
    private const string Kept = "dnd-2024:spell:ember-dart";

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();
    private readonly List<(MigrationSubjectKind Kind, IReferencesEntries Document)> _documents = [];

    public async ValueTask InitializeAsync()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);
        await Import(SamplePackJson());
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task OnlyAdministratorsSeeWhatIsRemovedAndWhereItIsUsed()
    {
        _context.CurrentUser.IsAdministrator.Returns(false);
        _context.CurrentUser.IsPackagePublisher.Returns(true);

        await Assert.ThrowsAsync<AccessDeniedException>(async () => await List());
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await References(Removed));
    }

    [Fact]
    public async Task CountsEveryObjectOncePerPlace()
    {
        await RemoveTheOldItem();
        foreach (var (kind, create) in ReferencingAggregates.Build().Values)
        {
            _documents.Add((kind, create()));
        }

        var row = Assert.Single((await List()).Entries);

        Assert.Equal((Removed, "Old item"), (row.EntryId, row.Name));
        Assert.Equal(_context.Clock.Now, row.RemovedAt);
        Assert.Equal(new ReferenceCountsResponse(1, 2, 3, 2, 7), row.References);
        var references = (await References(Removed))!.References;
        Assert.Equal(
            (1, 2, 3, 2, 7),
            (Count(CompendiumReferencePlace.Character), Count(CompendiumReferencePlace.Statblock),
                Count(CompendiumReferencePlace.Loot), Count(CompendiumReferencePlace.Encounter),
                Count(CompendiumReferencePlace.MarkdownLink)));

        int Count(CompendiumReferencePlace place) => references.Count(reference => reference.Place == place);
    }

    [Fact]
    public async Task ARemovedLayerIsUnusedWhileItsEntryIsActiveAndARemovedEntryIsNoLayer()
    {
        await Import(SecondPackJson());
        var smaller = SamplePackJson("1.1.0");
        smaller["entries"]!.AsArray().RemoveAt(0);
        await Import(smaller);
        _documents.Add((MigrationSubjectKind.Statblock, Statblock(CampaignId.New(), Kept)));

        var list = await List();

        var layer = Assert.Single(list.Layers);
        Assert.Equal((Kept, Sample, 0, false), (layer.EntryId, layer.PackId, layer.References.Total, layer.IsUsed));
        Assert.DoesNotContain(list.Entries, row => row.EntryId == Kept);
        Assert.Empty((await References(Kept, Sample))!.References);
        Assert.Null(await References(Kept));
        Assert.Null(await References(Kept, Second));
        Assert.Null(await References(packId: Sample));
        Assert.Null(await References("dnd-2024:spell:unknown"));
    }

    [Fact]
    public async Task ARetiredPackCountsTheObjectsThatUseAnyOfItsEntriesOnce()
    {
        var statblock = Statblock(CampaignId.New(), Kept, "dnd-2024:spell:frost-veil");
        _documents.Add((MigrationSubjectKind.Statblock, statblock));
        Assert.Null(await References(packId: Sample));

        await new RetireContentPackCommandHandler(_context.ContentPackRetirements, _context.Policy)
            .Handle(new RetireContentPackCommand(Sample), Token);

        var list = await List();
        var pack = Assert.Single(list.Packs);
        Assert.Equal((Sample, 1, 1), (pack.PackId, pack.References.Statblocks, pack.References.Total));
        Assert.Empty(list.Layers);
        Assert.Equal(5, list.Entries.Count);
        Assert.Equal([1, 1, 0, 0, 0], list.Entries.Select(row => row.References.Total));
        var reference = Assert.Single((await References(packId: Sample))!.References);
        Assert.Equal(["Ember Dart", "Frost Veil"], reference.Entries.Select(entry => entry.Name));
        var entryOfPack = await References(Kept, Sample);
        Assert.Equal((Kept, null), (entryOfPack!.EntryId, entryOfPack.PackId));
    }

    [Fact]
    public async Task ADeletedObjectCountsAndCannotBeOpened()
    {
        await RemoveTheOldItem();
        var campaign = LiveCampaign(_context.SignedIn);
        var deleted = Statblock(campaign.Id, Removed);
        deleted.Delete(_context.Clock.Now);
        _documents.Add((MigrationSubjectKind.Statblock, deleted));

        Assert.Equal(1, Assert.Single((await List()).Entries).References.Statblocks);
        var reference = Assert.Single((await References(Removed))!.References);

        Assert.Equal((true, false), (reference.IsDeleted, reference.CanOpen));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task OnlyWhoMayEditTheCampaignOpensItsContent(bool isGameMaster)
    {
        await RemoveTheOldItem();
        var campaign = LiveCampaign(isGameMaster ? _context.SignedIn : UserId.New());
        _documents.Add((MigrationSubjectKind.Statblock, Statblock(campaign.Id, Removed)));
        _documents.Add((MigrationSubjectKind.Campaign, campaign));
        _documents.Add((MigrationSubjectKind.Character, Character(campaign.Id, ownerId: null)));
        _documents.Add((MigrationSubjectKind.Character, Character(campaign.Id, _context.SignedIn)));

        var references = (await References(Removed))!.References;

        Assert.All(references, reference => Assert.Equal(campaign.Name, reference.CampaignName));
        Assert.Equal(isGameMaster, Assert.Single(references, reference => reference.Kind == MigrationSubjectKind.Statblock).CanOpen);
        Assert.Equal(
            isGameMaster ? [true, true] : [false, true],
            references.Where(reference => reference.Kind == MigrationSubjectKind.Character)
                .OrderBy(reference => reference.Name, StringComparer.Ordinal)
                .Select(reference => reference.CanOpen));
    }

    [Fact]
    public async Task ASessionLogIsNamedAfterItsSessionAndLinksToIt()
    {
        await RemoveTheOldItem();
        var campaign = LiveCampaign(_context.SignedIn);
        var session = Session.Create(campaign.Id, "The gate", date: null, _context.Clock.Now);
        await _context.Sessions.AddAsync(session, Token);
        _documents.Add((MigrationSubjectKind.SessionLog, Log(session, _context.SignedIn, SessionLogKind.GameMaster)));

        var reference = Assert.Single((await References(Removed))!.References);

        Assert.Equal(("The gate", session.Id, true), (reference.Name, reference.SessionId, reference.CanOpen));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AnUnreleasedDiaryOpensOnlyForItsAuthor(bool isAuthor)
    {
        await RemoveTheOldItem();
        var campaign = LiveCampaign(_context.SignedIn);
        var session = Session.Create(campaign.Id, "The gate", date: null, _context.Clock.Now);
        await _context.Sessions.AddAsync(session, Token);
        var author = isAuthor ? _context.SignedIn : UserId.New();
        _documents.Add((MigrationSubjectKind.SessionLog, Log(session, author, SessionLogKind.Diary)));

        var reference = Assert.Single((await References(Removed))!.References);

        Assert.Equal((false, isAuthor), (reference.IsDeleted, reference.CanOpen));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task WorldsAndTheirArticlesOpenForWhoMayEditThem(bool isOwner)
    {
        await RemoveTheOldItem();
        var world = _context.Has(WorldFactory.Own(isOwner ? _context.SignedIn : UserId.New()));
        world.Update(world.Name, $"[it](entry:{Removed})", settingNotes: null, _context.Clock.Now);
        _documents.Add((MigrationSubjectKind.World, world));
        _documents.Add((MigrationSubjectKind.Article, Article(ArticleScope.OfWorld(world.Id))));

        var references = (await References(Removed))!.References;

        Assert.Equal(2, references.Count);
        Assert.All(references, reference => Assert.Equal((world.Name, isOwner), (reference.WorldName, reference.CanOpen)));
    }

    [Fact]
    public async Task ContentOfADeletedCampaignIsDeletedButACharacterStaysWithItsOwner()
    {
        await RemoveTheOldItem();
        var campaign = LiveCampaign(_context.SignedIn);
        campaign.Delete(_context.Clock.Now);
        _documents.Add((MigrationSubjectKind.Statblock, Statblock(campaign.Id, Removed)));
        _documents.Add((MigrationSubjectKind.Character, Character(campaign.Id, _context.SignedIn)));

        var references = (await References(Removed))!.References;

        var character = Assert.Single(references, reference => reference.Kind == MigrationSubjectKind.Character);
        Assert.Equal((null, false, true), (character.CampaignId, character.IsDeleted, character.CanOpen));
        var statblock = Assert.Single(references, reference => reference.Kind == MigrationSubjectKind.Statblock);
        Assert.Equal((true, false), (statblock.IsDeleted, statblock.CanOpen));
    }

    private SessionLog Log(Session session, UserId author, SessionLogKind kind) =>
        new(
            SessionLogId.New(), session.Id, session.CampaignId, author, kind,
            kind == SessionLogKind.GameMaster ? null : CharacterId.New(),
            $"[it](entry:{Removed})", "Hidden words", isReleased: false, isSecretReleased: false, _context.Clock.Now,
            _context.Clock.Now, deletedAt: null);

    private Article Article(ArticleScope scope) =>
        new(
            ArticleId.New(), scope,
            [new ArticleText(ContentLanguage.English, "Old gate", [], null, null, null, $"[it](entry:{Removed})", NpcTexts.Empty)],
            ArticleCategory.Geography, parentId: null, order: null, ArticleStatus.Draft, [], [], "gate", _context.Clock.Now, _context.Clock.Now, deletedAt: null);

    private async Task RemoveTheOldItem()
    {
        var smaller = SamplePackJson("1.1.0");
        smaller["entries"]!.AsArray().RemoveAt(4);
        await Import(smaller);
    }

    private Campaign LiveCampaign(UserId gameMaster)
    {
        var world = _context.Has(WorldFactory.Own(gameMaster));
        return _context.Has(CampaignFactory.Start(world, gameMaster));
    }

    private Statblock Statblock(CampaignId campaignId, string entryId, string? copiedFrom = null) =>
        new(
            StatblockId.New(), campaignId, "Guard", "{}", StateVersions.Current, notes: null,
            StatblockBase.OfEntry(CompendiumEntryId.From(entryId)),
            copiedFrom is null ? null : CompendiumEntryId.From(copiedFrom), "guard",
            _context.Clock.Now, _context.Clock.Now, deletedAt: null);

    private static Character Character(CampaignId campaignId, UserId? ownerId) =>
        new(
            CharacterId.New(), ownerId, Domain.RuleSystems.RuleSystemCatalog.DnD2024, ownerId is null ? "Ana" : "Bo",
            CharacterStatus.Active, $$"""{"has":"{{Removed}}"}""", draft: null, StateVersions.Current,
            [new CampaignAssignment(campaignId, WorldFactory.CreatedAt, EndedAt: null)], origin: null, campaignId,
            WorldFactory.CreatedAt, updatedAt: null, deletedAt: null);

    private static JsonNode SamplePackJson(string version = "1.0.0")
    {
        var pack = JsonNode.Parse(SampleContentPack.Load(Sample).Pack)!;
        pack["manifest"]!["version"] = version;
        var item = pack["entries"]![4]!;
        item["id"] = Removed;
        item["type"] = "item";
        item["name"] = new JsonObject { ["en"] = "Old item" };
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

        return pack;
    }

    private async Task Import(JsonNode pack) =>
        await new ImportContentPackCommandHandler(_context.ContentPackImporter, _context.WriteLock, _context.MigrationRuns)
            .Handle(new ImportContentPackCommand(pack.ToJsonString(), SampleContentPack.Load(Sample).Images), Token);

    private CompendiumUsage Usage() =>
        _context.CompendiumUsageOf(_documents.GroupBy(found => found.Kind).Select(group =>
        {
            var documents = group.Select(found => (Id: Guid.NewGuid(), found.Document)).ToArray();
            return (IReferencingDocuments)new InMemoryReferencingDocuments<IReferencesEntries>(
                group.Key,
                () => documents.Select(found => found.Document),
                document => documents.First(found => found.Document == document).Id,
                (_, _) => throw new InvalidOperationException("The clean up only reads."));
        }));

    private async Task<RemovedCompendiumResponse> List() =>
        await new ListRemovedCompendiumQueryHandler(Usage(), _context.Policy)
            .Handle(new ListRemovedCompendiumQuery("en"), Token);

    private async Task<CompendiumReferencesResponse?> References(string? entryId = null, string? packId = null) =>
        await new GetCompendiumReferencesQueryHandler(
                Usage(),
                new ReferencingObjectDescriber(
                    _context.Campaigns,
                    _context.Worlds,
                    _context.Sessions,
                    _context.CharacterAccess,
                    _context.CurrentUser,
                    _context.Readers),
                _context.Policy)
            .Handle(new GetCompendiumReferencesQuery(entryId, packId, "en"), Token);
}
