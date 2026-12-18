using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using NodaTime;

namespace DmTool.Application.Encounters;

public sealed class EncounterEditor(
    IEncounterRepository encounters, EncounterAccess access, EncounterResponses responses, IClock clock)
{
    public const int MaxRetries = 3;

    public Task<EncounterResponse> EditAsync(
        EncounterId id,
        IAuthorizationPolicy policy,
        EncounterPart part,
        Action<Encounter, Instant> change,
        CancellationToken cancellationToken) =>
        EditAsync(
            id,
            policy,
            part,
            (encounter, _, now) =>
            {
                change(encounter, now);
                return Task.CompletedTask;
            },
            cancellationToken);

    public async Task<EncounterResponse> EditAsync(
        EncounterId id,
        IAuthorizationPolicy policy,
        EncounterPart part,
        Func<Encounter, Campaign, Instant, Task> change,
        CancellationToken cancellationToken)
    {
        object?[]? expected = null;

        for (var attempt = 0; ; attempt++)
        {
            var encounter = await encounters.LoadLiveAsync(id, cancellationToken);
            var campaign = await access.AuthorizeAsync(
                encounter.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
            object?[] current = [.. part(encounter)];
            expected ??= current;

            if (!current.SequenceEqual(expected))
            {
                throw new ConcurrentChangeException();
            }

            await change(encounter, campaign, clock.GetCurrentInstant());

            try
            {
                await encounters.UpdateAsync(encounter, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
                continue;
            }

            return await responses.CreateAsync(encounter, campaign, cancellationToken);
        }
    }
}
