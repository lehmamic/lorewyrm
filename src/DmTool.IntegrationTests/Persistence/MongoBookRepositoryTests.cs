using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using DmTool.Infrastructure.Persistence.Books;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoBookRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly BookId Phb = BookId.From("dnd-2024:phb-2024");
    private static readonly BookId Mm = BookId.From("dnd-2024:mm-2024");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresALicenseOncePerUserAndBook()
    {
        var database = mongo.NewDatabase();
        await new BookLicenseIndexes().CreateAsync(database, Token);
        var licenses = new MongoBookLicenseRepository(database);
        var (user, other, administrator) = (UserId.New(), UserId.New(), UserId.New());
        var first = BookLicense.Assign(user, Phb, administrator, WorldFactory.CreatedAt);

        await licenses.AddAsync(first, Token);
        await licenses.AddAsync(BookLicense.Assign(user, Phb, other, WorldFactory.CreatedAt), Token);
        await licenses.AddAsync(BookLicense.Assign(user, Mm, administrator, WorldFactory.CreatedAt), Token);
        await licenses.AddAsync(BookLicense.Assign(other, Phb, administrator, WorldFactory.CreatedAt), Token);
        await licenses.RemoveAsync(user, Mm, Token);

        var stored = Assert.Single(await licenses.ListByUsersAsync([user], Token));
        Assert.Equal(
            (first.Id, first.UserId, first.BookId, first.AssignedBy, first.AssignedAt),
            (stored.Id, stored.UserId, stored.BookId, stored.AssignedBy, stored.AssignedAt));
        Assert.Equal(2, (await licenses.ListByUsersAsync([user, other], Token)).Count);
        Assert.Empty(await licenses.ListByUsersAsync([], Token));
        Assert.Equal(
            new[] { user, other }.Order(),
            (await licenses.ListByBooksAsync([Phb, Mm], Token)).Select(license => license.UserId).Order());
        Assert.Empty(await licenses.ListByBooksAsync([Mm], Token));
        Assert.Empty(await licenses.ListByBooksAsync([], Token));
    }

    [Fact]
    public async Task StoresAnUnlockOncePerCampaignBookAndGameMaster()
    {
        var database = mongo.NewDatabase();
        await new BookUnlockIndexes().CreateAsync(database, Token);
        var unlocks = new MongoBookUnlockRepository(database);
        var (campaign, gameMaster, second) = (CampaignId.New(), UserId.New(), UserId.New());
        BookUnlock Unlock(CampaignId id, UserId user) => new(BookUnlockId.New(), id, Phb, user, WorldFactory.CreatedAt);
        var first = Unlock(campaign, gameMaster);

        await unlocks.AddAsync(first, Token);
        await unlocks.AddAsync(Unlock(campaign, gameMaster), Token);
        await unlocks.AddAsync(Unlock(campaign, second), Token);
        await unlocks.AddAsync(Unlock(CampaignId.New(), gameMaster), Token);
        Assert.Equal(2, (await unlocks.ListByCampaignAsync(campaign, Token)).Count);

        await unlocks.RemoveAsync(campaign, Phb, second, Token);

        var stored = Assert.Single(await unlocks.ListByCampaignAsync(campaign, Token));
        Assert.Equal(
            (first.Id, first.CampaignId, first.BookId, first.UnlockedBy, first.UnlockedAt),
            (stored.Id, stored.CampaignId, stored.BookId, stored.UnlockedBy, stored.UnlockedAt));
    }
}
