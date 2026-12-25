using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCharacterAvatars;

public sealed class ListCharacterAvatarsQueryHandler(
    ICharacterRepository characters,
    ICampaignRepository campaigns,
    CharacterAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCharacterAvatarsQuery, IReadOnlyList<CharacterAvatarResponse>>
{
    public async ValueTask<IReadOnlyList<CharacterAvatarResponse>> Handle(
        ListCharacterAvatarsQuery query, CancellationToken cancellationToken)
    {
        Character[] pictured =
        [
            .. (await characters.FindByIdsAsync(query.CharacterIds, cancellationToken))
                .Where(character => !character.IsDeleted && character.Images.AvatarImageId is not null),
        ];

        if (pictured.Length == 0)
        {
            return [];
        }

        CampaignId[] campaignIds = [.. pictured.Select(character => character.CampaignId).OfType<CampaignId>().Distinct()];
        var campaignsById = campaignIds.Length == 0
            ? []
            : (await campaigns.FindByIdsAsync(campaignIds, cancellationToken)).ToDictionary(campaign => campaign.Id);

        return
        [
            .. pictured
                .Where(character => access.CanAccess(
                    character,
                    character.CampaignId is { } id ? campaignsById.GetValueOrDefault(id) : null,
                    policy))
                .Select(character => new CharacterAvatarResponse(
                    character.Id.Value, character.Images.AvatarImageId!.Value.Value)),
        ];
    }
}
