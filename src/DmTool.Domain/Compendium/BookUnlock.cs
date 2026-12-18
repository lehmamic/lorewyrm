using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed class BookUnlock : Entity<BookUnlockId>
{
    public BookUnlock(BookUnlockId id, CampaignId campaignId, BookId bookId, UserId unlockedBy, Instant unlockedAt)
    {
        Id = id;
        CampaignId = campaignId;
        BookId = bookId;
        UnlockedBy = unlockedBy;
        UnlockedAt = unlockedAt;
    }

    public CampaignId CampaignId { get; }

    public BookId BookId { get; }

    public UserId UnlockedBy { get; }

    public Instant UnlockedAt { get; }

    public static BookUnlock Create(Campaign campaign, BookId book, UserId gameMaster, Instant now)
    {
        if (book.SystemId != campaign.RuleSystemId)
        {
            throw new DomainException($"The book {book} does not belong to the rule system of the campaign.");
        }

        if (campaign.Members.RoleOf(gameMaster) != CampaignRole.GameMaster)
        {
            throw new DomainException("Only a game master unlocks books in a campaign.");
        }

        return new BookUnlock(BookUnlockId.New(), campaign.Id, book, gameMaster, now);
    }

    public bool AppliesTo(Campaign campaign) =>
        CampaignId == campaign.Id
        && BookId.SystemId == campaign.RuleSystemId
        && campaign.Members.RoleOf(UnlockedBy) == CampaignRole.GameMaster;
}
