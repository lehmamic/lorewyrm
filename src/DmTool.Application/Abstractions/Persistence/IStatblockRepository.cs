using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Abstractions.Persistence;

public interface IStatblockRepository
{
    Task<Statblock?> FindByIdAsync(StatblockId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Statblock>> FindByIdsAsync(
        IReadOnlyCollection<StatblockId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Statblock>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken);

    Task AddAsync(Statblock statblock, CancellationToken cancellationToken);

    Task UpdateAsync(Statblock statblock, CancellationToken cancellationToken);
}
