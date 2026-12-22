using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Encounters;
using NodaTime;

namespace DmTool.Application.Encounters;

public sealed class PlayedEncounters(
    IEncounterRepository encounters, ISessionRepository sessions, IClock clock)
{
    public const int MaxRetries = 3;

    public Task MarkAsync(EncounterId id, Instant endedAt, CancellationToken cancellationToken) =>
        ChangeAsync(
            id,
            (encounter, now) =>
            {
                encounter.MarkPlayed(endedAt, now);
                return Task.CompletedTask;
            },
            cancellationToken);

    public Task TakeBackAsync(EncounterId id, Instant endedAt, CancellationToken cancellationToken) =>
        ChangeAsync(
            id,
            async (encounter, now) =>
            {
                if (encounter.PlayedAt == endedAt)
                {
                    encounter.TakeBackPlayed(endedAt, await LastEndedFightAsync(encounter, cancellationToken), now);
                }
            },
            cancellationToken);

    private async Task<Instant?> LastEndedFightAsync(Encounter encounter, CancellationToken cancellationToken) =>
        (await sessions.ListByCampaignsAsync([encounter.CampaignId], cancellationToken))
            .Max(session => session.Run.Value.FindFight(encounter.Id)?.EndedAt);

    private async Task ChangeAsync(
        EncounterId id, Func<Encounter, Instant, Task> change, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            if (await encounters.FindByIdAsync(id, cancellationToken) is not { IsDeleted: false } encounter)
            {
                return;
            }

            var before = encounter.PlayedAt;
            await change(encounter, clock.GetCurrentInstant());

            if (encounter.PlayedAt == before)
            {
                return;
            }

            try
            {
                await encounters.UpdateAsync(encounter, cancellationToken);
                return;
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }
        }
    }
}
