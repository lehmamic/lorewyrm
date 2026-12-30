using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;

namespace DmTool.Application.Tests;

internal sealed class InMemoryEncounterRepository : IEncounterRepository
{
    private readonly Dictionary<EncounterId, Encounter> _encounters = [];

    public Action<Encounter>? CompetingChange { get; set; }

    public Encounter Stored(Guid id) => _encounters[EncounterId.From(id)];

    public Task<Encounter?> FindByIdAsync(EncounterId id, CancellationToken cancellationToken) =>
        Task.FromResult(_encounters.TryGetValue(id, out var encounter) ? Copy(encounter) : null);

    public Task<IReadOnlyList<Encounter>> FindByIdsAsync(
        IReadOnlyCollection<EncounterId> ids, CancellationToken cancellationToken) =>
        Find(encounter => ids.Contains(encounter.Id));

    public Task<IReadOnlyList<Encounter>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        Find(encounter => !encounter.IsDeleted && encounter.CampaignId == campaignId);

    public Task AddAsync(Encounter encounter, CancellationToken cancellationToken)
    {
        _encounters[encounter.Id] = Copy(encounter);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(Encounter encounter, CancellationToken cancellationToken)
    {
        var stored = _encounters[encounter.Id];

        if (CompetingChange is { } compete)
        {
            CompetingChange = null;
            compete(stored);
            stored.MarkSaved(NextVersion(stored));
        }

        if (stored.Version != encounter.Version)
        {
            throw new ConcurrentChangeException();
        }

        encounter.MarkSaved(NextVersion(encounter));
        return AddAsync(encounter, cancellationToken);
    }

    private static long NextVersion(Encounter encounter) => (encounter.Version ?? 0) + 1;

    private static Encounter Copy(Encounter encounter) =>
        new(
            encounter.Id,
            encounter.CampaignId,
            encounter.Title,
            encounter.Combatants,
            encounter.ParticipantIds,
            encounter.SceneIds,
            encounter.SessionId,
            encounter.CreatedAt,
            encounter.UpdatedAt,
            encounter.DeletedAt,
            encounter.Version,
            encounter.PlayedAt,
            encounter.Hazards);

    private Task<IReadOnlyList<Encounter>> Find(Func<Encounter, bool> predicate) =>
        Task.FromResult<IReadOnlyList<Encounter>>([.. _encounters.Values.Where(predicate).Select(Copy)]);
}
