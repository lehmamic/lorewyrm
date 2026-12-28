using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;

namespace DmTool.Application.Tests;

internal sealed class OverlappedEncounterRepository(IEncounterRepository encounters) : IEncounterRepository
{
    public Func<Task>? BeforeLoad { get; set; }

    public Func<Task>? BeforeUpdate { get; set; }

    public async Task<Encounter?> FindByIdAsync(EncounterId id, CancellationToken cancellationToken)
    {
        if (BeforeLoad is { } overlap)
        {
            BeforeLoad = null;
            await overlap();
        }

        return await encounters.FindByIdAsync(id, cancellationToken);
    }

    public Task<IReadOnlyList<Encounter>> FindByIdsAsync(
        IReadOnlyCollection<EncounterId> ids, CancellationToken cancellationToken) =>
        encounters.FindByIdsAsync(ids, cancellationToken);

    public Task<IReadOnlyList<Encounter>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        encounters.ListByCampaignAsync(campaignId, cancellationToken);

    public Task AddAsync(Encounter encounter, CancellationToken cancellationToken) =>
        encounters.AddAsync(encounter, cancellationToken);

    public async Task UpdateAsync(Encounter encounter, CancellationToken cancellationToken)
    {
        if (BeforeUpdate is { } overlap)
        {
            BeforeUpdate = null;
            await overlap();
        }

        await encounters.UpdateAsync(encounter, cancellationToken);
    }
}
