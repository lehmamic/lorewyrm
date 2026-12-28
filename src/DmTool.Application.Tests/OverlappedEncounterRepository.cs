using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;

namespace DmTool.Application.Tests;

internal sealed class OverlappedEncounterRepository(IEncounterRepository encounters, Func<Task> overlap) : IEncounterRepository
{
    private Func<Task>? _overlap = overlap;

    public Task<Encounter?> FindByIdAsync(EncounterId id, CancellationToken cancellationToken) =>
        encounters.FindByIdAsync(id, cancellationToken);

    public Task<IReadOnlyList<Encounter>> FindByIdsAsync(
        IReadOnlyCollection<EncounterId> ids, CancellationToken cancellationToken) =>
        encounters.FindByIdsAsync(ids, cancellationToken);

    public Task<IReadOnlyList<Encounter>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        encounters.ListByCampaignAsync(campaignId, cancellationToken);

    public Task AddAsync(Encounter encounter, CancellationToken cancellationToken) =>
        encounters.AddAsync(encounter, cancellationToken);

    public async Task UpdateAsync(Encounter encounter, CancellationToken cancellationToken)
    {
        if (_overlap is { } run)
        {
            _overlap = null;
            await run();
        }

        await encounters.UpdateAsync(encounter, cancellationToken);
    }
}
