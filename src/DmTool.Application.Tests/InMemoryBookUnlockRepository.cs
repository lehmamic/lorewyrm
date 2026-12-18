using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Tests;

internal sealed class InMemoryBookUnlockRepository : IBookUnlockRepository
{
    private readonly Dictionary<(CampaignId, BookId, UserId), BookUnlock> _unlocks = [];

    public IReadOnlyCollection<BookUnlock> All => _unlocks.Values;

    public Task<IReadOnlyList<BookUnlock>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<BookUnlock>>([.. _unlocks.Values.Where(unlock => unlock.CampaignId == campaignId)]);

    public Task AddAsync(BookUnlock unlock, CancellationToken cancellationToken)
    {
        _unlocks.TryAdd((unlock.CampaignId, unlock.BookId, unlock.UnlockedBy), unlock);
        return Task.CompletedTask;
    }

    public Task RemoveAsync(CampaignId campaignId, BookId bookId, UserId unlockedBy, CancellationToken cancellationToken)
    {
        _unlocks.Remove((campaignId, bookId, unlockedBy));
        return Task.CompletedTask;
    }
}
