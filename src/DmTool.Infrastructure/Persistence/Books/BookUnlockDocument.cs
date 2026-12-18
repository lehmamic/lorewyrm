using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Books;

internal sealed record BookUnlockDocument(
    BookUnlockId Id,
    CampaignId CampaignId,
    string BookId,
    UserId UnlockedBy,
    Instant UnlockedAt)
{
    public const string CollectionName = "bookUnlocks";

    public static BookUnlockDocument From(BookUnlock unlock) =>
        new(unlock.Id, unlock.CampaignId, unlock.BookId.Value, unlock.UnlockedBy, unlock.UnlockedAt);

    public BookUnlock ToUnlock() =>
        new(Id, CampaignId, Domain.Compendium.BookId.From(BookId), UnlockedBy, UnlockedAt);
}
