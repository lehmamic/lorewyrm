using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Statblocks;

internal static class StatblockLoading
{
    public const string Resource = "stat block";

    public static async Task<Statblock> LoadLiveAsync(
        this IStatblockRepository statblocks, StatblockId id, CancellationToken cancellationToken) =>
        await statblocks.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } statblock
            ? statblock
            : throw new ResourceNotFoundException(Resource);

    public static async Task<Statblock> LoadAsync(
        this IStatblockRepository statblocks, StatblockId id, CancellationToken cancellationToken) =>
        await statblocks.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException(Resource);

    public static async Task EnsureSourceKeyIsFreeAsync(
        this IStatblockRepository statblocks, Statblock statblock, CancellationToken cancellationToken)
    {
        if (statblock.SourceKey is null)
        {
            return;
        }

        var live = await statblocks.ListByCampaignAsync(statblock.CampaignId, cancellationToken);
        if (live.Any(other => other.Id != statblock.Id && other.SourceKey == statblock.SourceKey))
        {
            throw new ConflictException($"A stat block with the source key '{statblock.SourceKey}' already exists here.");
        }
    }

    public static async Task<bool> IsUsedAsBaseAsync(
        this IStatblockRepository statblocks, Statblock statblock, CancellationToken cancellationToken) =>
        (await statblocks.ListByCampaignAsync(statblock.CampaignId, cancellationToken))
        .Any(other => other.Base?.StatblockId == statblock.Id);

    public static async Task<IReadOnlyList<Statblock>> FindLiveInAsync(
        this IStatblockRepository statblocks,
        Campaign campaign,
        IReadOnlyCollection<StatblockId> ids,
        CancellationToken cancellationToken) =>
        ids.Count == 0
            ? []
            :
            [
                .. (await statblocks.FindByIdsAsync(ids, cancellationToken))
                    .Where(statblock => !statblock.IsDeleted && statblock.CampaignId == campaign.Id),
            ];
}
