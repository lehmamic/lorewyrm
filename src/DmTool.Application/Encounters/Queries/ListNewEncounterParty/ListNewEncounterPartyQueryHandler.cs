using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Queries.ListNewEncounterParty;

public sealed class ListNewEncounterPartyQueryHandler(
    EncounterAccess access, ICharacterRepository characters, IAuthorizationPolicy policy)
    : IQueryHandler<ListNewEncounterPartyQuery, IReadOnlyList<EncounterCharacterResponse>>
{
    public async ValueTask<IReadOnlyList<EncounterCharacterResponse>> Handle(
        ListNewEncounterPartyQuery query, CancellationToken cancellationToken)
    {
        var campaign = await access.AuthorizeAsync(
            query.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        var party = Encounter.PartyOf(campaign.Id, await characters.ListByCampaignAsync(campaign.Id, cancellationToken));

        return [.. party.ToEncounterResponses(character => character.Status == CharacterStatus.Active)];
    }
}
