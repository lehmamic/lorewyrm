using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record RemovedCharacterAdditionDocument(
    CharacterAdditionDocument Addition, CampaignId? CampaignId, Instant RemovedAt)
{
    public static IReadOnlyList<RemovedCharacterAdditionDocument>? FromList(IReadOnlyList<RemovedCharacterAddition> removed) =>
        removed.Count > 0
            ?
            [
                .. removed.Select(entry => new RemovedCharacterAdditionDocument(
                    CharacterAdditionDocument.From(entry.Addition), entry.CampaignId, entry.RemovedAt)),
            ]
            : null;

    public RemovedCharacterAddition ToRemovedAddition() => new(Addition.ToAddition(), CampaignId, RemovedAt);
}
