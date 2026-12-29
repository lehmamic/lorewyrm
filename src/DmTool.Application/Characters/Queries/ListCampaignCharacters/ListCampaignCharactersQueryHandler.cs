using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCampaignCharacters;

public sealed class ListCampaignCharactersQueryHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCampaignCharactersQuery, IReadOnlyList<CharacterResponse>>
{
    public async ValueTask<IReadOnlyList<CharacterResponse>> Handle(ListCampaignCharactersQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        Character[] visible =
        [
            .. (await characters.ListByCampaignAsync(campaign.Id, cancellationToken))
                .Where(character => character.NpcArticleId is null && access.CanRead(character, campaign, policy))
                .OrderByDescending(access.IsOwner)
                .ThenBy(character => character.CreatedAt)
                .ThenBy(character => character.Id.Value),
        ];

        return await responses.CreateAsync(visible, cancellationToken);
    }
}
