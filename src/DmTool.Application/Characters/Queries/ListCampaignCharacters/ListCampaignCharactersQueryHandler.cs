using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCampaignCharacters;

public sealed class ListCampaignCharactersQueryHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterAccess access,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignCharactersQuery, IReadOnlyList<CharacterResponse>>
{
    public async ValueTask<IReadOnlyList<CharacterResponse>> Handle(ListCampaignCharactersQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return
        [
            .. (await characters.ListByCampaignAsync(campaign.Id, cancellationToken))
                .Where(character => access.CanAccess(character, campaign, policy))
                .OrderBy(character => character.CreatedAt)
                .ThenBy(character => character.Id.Value)
                .Select(character => character.ToResponse(viewerCanEdit: true)),
        ];
    }
}
