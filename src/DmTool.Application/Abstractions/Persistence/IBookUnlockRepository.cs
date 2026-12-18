using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public interface IBookUnlockRepository
{
    Task<IReadOnlyList<BookUnlock>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task AddAsync(BookUnlock unlock, CancellationToken cancellationToken);

    Task RemoveAsync(CampaignId campaignId, BookId bookId, UserId unlockedBy, CancellationToken cancellationToken);
}
