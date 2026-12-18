using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Encounters;

namespace DmTool.Application.Encounters;

internal static class EncounterLoading
{
    public const string Resource = "encounter";

    public static async Task<Encounter> LoadLiveAsync(
        this IEncounterRepository encounters, EncounterId id, CancellationToken cancellationToken) =>
        await encounters.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } encounter
            ? encounter
            : throw new ResourceNotFoundException(Resource);

    public static async Task<Encounter> LoadAsync(
        this IEncounterRepository encounters, EncounterId id, CancellationToken cancellationToken) =>
        await encounters.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException(Resource);
}
