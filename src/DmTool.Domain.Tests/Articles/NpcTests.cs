using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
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
    public void OnlyAPersonOfACampaignIsAnNpc()
    {
        var person = Npc();
        var worldPerson = ArticleFactory.InWorld(World, "Mira", ArticleCategory.Person);
        var plot = ArticleFactory.InCampaign(Campaign);

        person.ChangeNpc(Details(), Later);
        person.Release(Later);

        Assert.True(person.IsReleased);
        foreach (var article in new[] { worldPerson, plot })
        {
            Assert.Throws<DomainException>(() => article.ChangeNpc(Details(), Later));
            Assert.Throws<DomainException>(() => article.Release(Later));
        }
    }

    [Fact]
    public void AnotherCategoryKeepsTheDetailsAndClearsTheRelease()
    {
        var person = Npc();
        person.ChangeNpc(Details(appearance: "Scarred"), Later);
        person.Release(Later);

        Change(person, ArticleCategory.Organisation);
        Change(person, ArticleCategory.Person);

        Assert.False(person.IsReleased);
        Assert.Equal("Scarred", person.Npc?.Appearance);
    }

    [Fact]
    public void ANormalSaveKeepsTheReleaseAndItCanBeWithdrawn()
    {
        var person = Npc();
        Assert.False(person.IsReleased);
        person.Release(Later);

        Change(person, ArticleCategory.Person);
        Assert.True(person.IsReleased);

        person.Withdraw(Later);
        Assert.False(person.IsReleased);
    }

    [Fact]
    public void ADeletedNpcCannotBeChanged()
    {
        var person = Npc();
        person.Delete(Later);

        Assert.Throws<DomainException>(() => person.ChangeNpc(Details(), Later));
        Assert.Throws<DomainException>(() => person.Release(Later));
        Assert.Throws<DomainException>(() => person.Withdraw(Later));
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

    private static Article Npc() => ArticleFactory.InCampaign(Campaign, "Captain Vex", ArticleCategory.Person);

    private static void Change(Article article, ArticleCategory category) =>
        article.Update(article.Name, category, article.Status, article.Summary, article.Content, Later);

    private static NpcDetails Details(string? appearance = null, string? secret = null, IReadOnlyList<LootItem>? loot = null) =>
        new(appearance, null, null, null, null, secret, null, loot ?? []);
}
