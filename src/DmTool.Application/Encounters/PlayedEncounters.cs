using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Application.Encounters;

public sealed class PlayedEncounters(
    IEncounterRepository encounters, ISessionRepository sessions, IClock clock)
{
    public const int MaxRetries = 3;

    public Task MarkAsync(EncounterId id, SessionId sessionId, CancellationToken cancellationToken) =>
        ChangeAsync(
            id,
            async (encounter, now) =>
            {
                var session = await sessions.FindByIdAsync(sessionId, cancellationToken);

                if (session?.Run.Value.FindFight(id)?.EndedAt is { } endedAt)
                {
                    encounter.MarkPlayed(endedAt, now);
                }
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

            await change(encounter, clock.GetCurrentInstant());

            try
            {
                // Saved even when nothing changed, so that an overlapping command gets a conflict and reads the fights again.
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
