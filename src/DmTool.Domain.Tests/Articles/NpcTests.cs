using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Articles;

public sealed class NpcTests
{
    private static readonly Instant Later = WorldFactory.CreatedAt.Plus(Duration.FromHours(1));
    private static readonly UserId GameMaster = UserId.New();
    private static readonly World World = WorldFactory.Own(GameMaster);
    private static readonly Campaign Campaign = CampaignFactory.Start(World, GameMaster);

    [Theory]
    [InlineData(ArticleCategory.Plot)]
    [InlineData(ArticleCategory.Scene)]
    public void APlotOrSceneHoldsAnNpcOnce(ArticleCategory category)
    {
        var (holder, vex, abel) = (Seed(category), Seed(ArticleCategory.Person), Seed(ArticleCategory.Person));

        holder.AssignNpc(vex, Later);
        holder.AssignNpc(abel, Later);
        holder.AssignNpc(vex, Later);

        Assert.Equal([vex.Id, abel.Id], holder.AssignedNpcs.Value);
        Assert.Null(holder.AssignedNpcs.RevealTo(CampaignRole.Player));

        holder.UnassignNpc(vex.Id, Later);
        holder.UnassignNpc(vex.Id, Later);

        Assert.Equal([abel.Id], holder.AssignedNpcs.Value);
    }

    [Fact]
    public void OnlyPlotsAndScenesOfACampaignHoldLiveNpcsOfThatCampaign()
    {
        var (scene, vex) = (Seed(ArticleCategory.Scene), Seed(ArticleCategory.Person));
        var deleted = Seed(ArticleCategory.Person);
        deleted.Delete(Later);
        var foreign = ArticleFactory.InCampaign(CampaignFactory.Start(World, GameMaster), "Abel", ArticleCategory.Person);

        Assert.Throws<DomainException>(() => Seed(ArticleCategory.Organisation).AssignNpc(vex, Later));
        Assert.Throws<DomainException>(() => ArticleFactory.InWorld(World, "Myth", ArticleCategory.Plot).AssignNpc(vex, Later));
        Assert.Throws<DomainException>(() => scene.AssignNpc(Seed(ArticleCategory.Organisation), Later));
        Assert.Throws<DomainException>(() => scene.AssignNpc(deleted, Later));
        Assert.Throws<DomainException>(() => scene.AssignNpc(foreign, Later));
        Assert.Empty(scene.AssignedNpcs.Value);
    }

    [Fact]
    public void HoldsALimitedNumberOfNpcs()
    {
        var scene = Seed(ArticleCategory.Scene);

        for (var index = 0; index < Article.MaxAssignedNpcs; index++)
        {
            scene.AssignNpc(Seed(ArticleCategory.Person), Later);
        }

        Assert.Throws<DomainException>(() => scene.AssignNpc(Seed(ArticleCategory.Person), Later));
    }

    [Theory]
    [InlineData(ArticleCategory.Plot, 1)]
    [InlineData(ArticleCategory.General, 0)]
    public void ASaveWithACategoryThatHoldsNoNpcsDropsThem(ArticleCategory category, int kept)
    {
        var scene = Seed(ArticleCategory.Scene);
        scene.AssignNpc(Seed(ArticleCategory.Person), Later);

        scene.Update(scene.Name, category, null, null, null, Later);

        Assert.Equal(kept, scene.AssignedNpcs.Value.Count);
    }

    [Fact]
    public void KeepsTrimmedTextsAndLeavesOutEmptyOnes()
    {
        var npc = Details(appearance: " Scarred ", secret: "  ", loot: [LootItem.OfText(" 2d6 gold ")]);

        Assert.Equal("Scarred", npc.Appearance);
        Assert.Null(npc.Secret);
        Assert.Equal("2d6 gold", Assert.Single(npc.Loot.Value).Text);
    }

    [Fact]
    public void LimitsTextsAndLoot()
    {
        Assert.Throws<DomainException>(() => Details(appearance: new string('a', NpcDetails.TextMaxLength + 1)));
        Assert.Throws<DomainException>(() => Details(secret: new string('a', NpcDetails.TextMaxLength + 1)));
        Assert.Throws<DomainException>(() => LootItem.OfText(" "));
        Assert.Throws<DomainException>(() => LootItem.OfText(new string('a', LootItem.TextMaxLength + 1)));
        Assert.Throws<DomainException>(() =>
            Details(loot: [.. Enumerable.Repeat(LootItem.OfText("Coin"), NpcDetails.LootMaxCount + 1)]));
    }

    [Fact]
    public void KeepsMotivationRelationshipsAndRumoursAsSecrets()
    {
        var npc = new NpcDetails(null, null, " Gold ", " Hates Mira ", " A ghost ", null, null, []);

        foreach (var details in new[] { npc, npc.WithStatblock(NpcStatblock.OfStatblock(StatblockId.New())) })
        {
            Assert.Equal(
                ("Gold", "Hates Mira", "A ghost"),
                (details.Motivation?.Value, details.Relationships?.Value, details.Rumours?.Value));
            Assert.Null(details.Motivation?.RevealTo(CampaignRole.Player));
            Assert.Null(details.Relationships?.RevealTo(CampaignRole.Player));
            Assert.Null(details.Rumours?.RevealTo(CampaignRole.Player));
        }
    }

    [Fact]
    public void LimitsMotivationRelationshipsAndRumoursAndLeavesOutEmptyOnes()
    {
        var tooLong = new string('a', NpcDetails.TextMaxLength + 1);
        var empty = new NpcDetails(null, null, " ", "", " ", null, null, []);

        Assert.Null(empty.Motivation);
        Assert.Null(empty.Relationships);
        Assert.Null(empty.Rumours);
        Assert.Throws<DomainException>(() => new NpcDetails(null, null, tooLong, null, null, null, null, []));
        Assert.Throws<DomainException>(() => new NpcDetails(null, null, null, tooLong, null, null, null, []));
        Assert.Throws<DomainException>(() => new NpcDetails(null, null, null, null, tooLong, null, null, []));
    }

    [Fact]
    public void OnlyAPersonOfACampaignIsAnNpc()
    {
        var person = Npc();
        var worldPerson = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        var plot = ArticleFactory.InCampaign(Campaign);

        person.ChangeNpc(Details(), Later);

        foreach (var article in new[] { worldPerson, plot })
        {
            Assert.Throws<DomainException>(() => article.ChangeNpc(Details(), Later));
        }
    }

    [Fact]
    public void AnotherCategoryKeepsTheDetailsAndTheStatus()
    {
        var person = Npc();
        person.ChangeNpc(Details(appearance: "Scarred"), Later);
        person.ChangeStatus(ArticleStatus.Published, Later);

        Change(person, ArticleCategory.Organisation);
        Change(person, ArticleCategory.Person);

        Assert.True(person.IsPublished);
        Assert.Equal("Scarred", person.Npc?.Appearance);
    }

    [Fact]
    public void ADeletedNpcCannotBeChanged()
    {
        var person = Npc();
        person.Delete(Later);

        Assert.Throws<DomainException>(() => person.ChangeNpc(Details(), Later));
        Assert.Throws<DomainException>(() => person.ChangeStatus(ArticleStatus.Published, Later));
    }

    [Fact]
    public void APersonHasATrimmedRoleThatCanBeCleared()
    {
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);

        person.ChangeRole(" Harbour master ", Later);
        Assert.Equal("Harbour master", person.Role);

        person.ChangeRole(" ", Later);
        Assert.Null(person.Role);
        Assert.Throws<DomainException>(() => person.ChangeRole(new string('a', Article.RoleMaxLength + 1), Later));
    }

    [Fact]
    public void OnlyAPersonHasARoleAndAnotherCategoryDropsIt()
    {
        var person = Npc();
        person.ChangeRole("Captain", Later);

        Change(person, ArticleCategory.Person);
        Assert.Equal("Captain", person.Role);

        Change(person, ArticleCategory.Organisation);
        Assert.Null(person.Role);
        Assert.Throws<DomainException>(() => person.ChangeRole("Captain", Later));
    }

    [Fact]
    public void ARoleIsTakenOnlyFromAnArticleThePersonCanReference()
    {
        var person = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);

        person.TakeRoleFrom(ArticleFactory.InWorld(World, "Captain", ArticleCategory.Profession), Later);

        Assert.Equal("Captain", person.Role);
        Assert.Throws<DomainException>(() =>
            person.TakeRoleFrom(ArticleFactory.InCampaign(Campaign, "Spy", ArticleCategory.Profession), Later));
    }

    [Theory]
    [InlineData("Captain")]
    [InlineData("Spy")]
    [InlineData("")]
    public void ATakenRoleKeepsItsSourceUntilARoleIsSet(string role)
    {
        var captain = ArticleFactory.InWorld(World, "Captain", ArticleCategory.Profession);
        var person = Npc();

        person.TakeRoleFrom(captain, Later);
        Change(person, ArticleCategory.Person);
        Assert.Equal(captain.Id, person.RoleSource);

        person.ChangeRole(role, Later);
        Assert.Null(person.RoleSource);
    }

    [Fact]
    public void AnotherCategoryDropsTheSourceOfTheRole()
    {
        var person = Npc();
        person.TakeRoleFrom(ArticleFactory.InWorld(World, "Captain", ArticleCategory.Profession), Later);

        Change(person, ArticleCategory.Organisation);

        Assert.Null(person.RoleSource);
    }

    [Fact]
    public void APersonRefersToAFactionAndALocation()
    {
        Assert.Equal(
            [ArticleReferenceFields.Faction, ArticleReferenceFields.Location],
            ArticleReferenceFields.For(ArticleCategory.Person).Select(field => field.Name));
    }

    [Fact]
    public void FormerNamesBecomeCurrentOnesAndLoseAgainstThem()
    {
        static string Rename(string _, string field) => field;

        Assert.Equal(
            ["seat", "faction", "location"],
            ArticleReferenceFields.WithCurrentNames(["affiliation", "seat", "faction", "residence"], field => field, Rename));
        Assert.Equal(
            ["seat", "faction", "affiliation"],
            ArticleReferenceFields.WithFormerNames(["seat", "faction"], field => field, Rename));
    }

    [Fact]
    public void AStatblockIsEitherAnEntryOrAnOwnOne()
    {
        var entry = NpcStatblock.OfEntry(CompendiumEntryId.From("dnd-2024:monster:cave-toad"));
        var own = NpcStatblock.OfStatblock(StatblockId.New());

        Assert.Null(entry.StatblockId);
        Assert.Null(own.EntryId);
    }

    [Fact]
    public void ChoicesAreLimitedAndDoNotMakeAnotherSource()
    {
        var toad = CompendiumEntryId.From("dnd-2024:monster:cave-toad");
        var chosen = NpcStatblock.OfEntry(toad, [new("knack", ["hide"])]);

        Assert.True(chosen.IsSameSource(NpcStatblock.OfEntry(toad)));
        Assert.NotEqual(NpcStatblock.OfEntry(toad), chosen);
        Assert.Equal(NpcStatblock.OfEntry(toad, [new("knack", ["hide"])]), chosen);
        foreach (var picks in new IReadOnlyList<NpcStatblockPick>[]
                 {
                     [.. Enumerable.Range(0, NpcStatblock.MaxChoices + 1).Select(n => new NpcStatblockPick($"c{n}", ["a"]))],
                     [new("knack", ["hide"]), new("knack", ["paws"])],
                     [new("knack", ["hide", "hide"])],
                     [new("knack", [.. Enumerable.Range(0, NpcStatblock.MaxOptions + 1).Select(n => $"o{n}")])],
                     [new(new string('a', NpcStatblock.ChoiceIdMaxLength + 1), ["hide"])],
                     [new("knack", [""])],
                 })
        {
            Assert.Throws<DomainException>(() => NpcStatblock.OfEntry(toad, picks));
        }
    }

    [Fact]
    public void TheMaximumOfTheHitPointsLapsesWithTheStatblockTheOtherVitalsStay()
    {
        var toad = NpcStatblock.OfEntry(CompendiumEntryId.From("dnd-2024:monster:cave-toad"));
        var npc = Npc();
        npc.ChangeNpc(NpcDetails.Empty.WithStatblock(toad), Later);
        var vitals = new NpcVitals(30, 5, 2, [new(CompendiumEntryId.From("dnd-2024:condition:prone"), 1)]);
        npc.ChangeVitals(vitals);
        var updatedAt = npc.UpdatedAt;

        npc.ChangeNpc(NpcDetails.Empty.WithStatblock(NpcStatblock.OfEntry(toad.EntryId!.Value, [new("knack", ["hide"])])), Later);
        Assert.Equal(vitals, npc.Vitals?.Value);
        npc.ChangeNpc(NpcDetails.Empty.WithStatblock(NpcStatblock.OfStatblock(StatblockId.New())), Later);

        Assert.Equal(new NpcVitals(null, 5, 2, vitals.Conditions), npc.Vitals?.Value);
        Assert.Equal(updatedAt, npc.UpdatedAt);
        Assert.Null(npc.Vitals?.RevealTo(CampaignRole.Player));
    }

    [Fact]
    public void VitalsBelongToAnNpcAndHaveTheLimitsOfAFighter()
    {
        var npc = Npc();
        npc.ChangeVitals(NpcVitals.None);

        Change(npc, ArticleCategory.Organisation);

        Assert.Null(npc.Vitals);
        Assert.Throws<DomainException>(() => npc.ChangeVitals(NpcVitals.None));
        Assert.Throws<DomainException>(() => new NpcVitals(10, 11, 0, []));
        Assert.Throws<DomainException>(() => new NpcVitals(null, -1, 0, []));
        Assert.Throws<DomainException>(() => new NpcVitals(null, 0, -1, []));
        var prone = new FighterCondition(CompendiumEntryId.From("dnd-2024:condition:prone"), 1);
        Assert.Throws<DomainException>(() => new NpcVitals(null, 0, 0, [prone, prone]));
    }

    private static Article Npc() => ArticleFactory.InCampaign(Campaign, "Captain Vex", ArticleCategory.Person);

    private static void Change(Article article, ArticleCategory category) =>
        article.Update(article.Name, category, article.Status, article.Summary, article.Content, Later);

    private static Article Seed(ArticleCategory category) => ArticleFactory.InCampaign(Campaign, "Vex", category);

    private static NpcDetails Details(string? appearance = null, string? secret = null, IReadOnlyList<LootItem>? loot = null) =>
        new(appearance, null, null, null, null, secret, null, loot ?? []);
}
