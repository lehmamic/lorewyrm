using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Tests;

internal sealed class InMemoryStatblockRepository : IStatblockRepository
{
    private readonly List<Statblock> _statblocks = [];

    public Queue<Statblock> CompetingSaves { get; } = [];

    public IReadOnlyList<Statblock> All => _statblocks;

    public Task<Statblock?> FindByIdAsync(StatblockId id, CancellationToken cancellationToken) =>
        Task.FromResult(_statblocks.FirstOrDefault(statblock => statblock.Id == id));

    public Task<IReadOnlyList<Statblock>> FindByIdsAsync(
        IReadOnlyCollection<StatblockId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Statblock>>([.. _statblocks.Where(statblock => ids.Contains(statblock.Id))]);

    public Task<IReadOnlyList<Statblock>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Statblock>>(
            [.. _statblocks.Where(statblock => !statblock.IsDeleted && statblock.CampaignId == campaignId)]);

    public Task<IReadOnlyList<StatblockMigrationCandidate>> ListMigrationCandidatesAsync(
        IReadOnlyCollection<CampaignId> campaignIds, PluginVersion target, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<StatblockMigrationCandidate>>(
        [
            .. _statblocks
                .Where(statblock => !statblock.IsDeleted
                                    && statblock.StateVersion != target
                                    && campaignIds.Contains(statblock.CampaignId))
                .Select(statblock => new StatblockMigrationCandidate(
                    statblock.Id, statblock.StateVersion, statblock.MigrationHold)),
        ]);

    public Task AddAsync(Statblock statblock, CancellationToken cancellationToken)
    {
        _statblocks.Add(statblock);
        return Task.CompletedTask;
    }

    public int UpdateCount { get; private set; }

    public Task UpdateAsync(Statblock statblock, CancellationToken cancellationToken)
    {
        UpdateCount++;
        if (!CompetingSaves.TryDequeue(out var winner))
        {
            return Task.CompletedTask;
        }

        _statblocks[_statblocks.FindIndex(known => known.Id == winner.Id)] = winner;
        throw new ConcurrentChangeException();
    }
}
