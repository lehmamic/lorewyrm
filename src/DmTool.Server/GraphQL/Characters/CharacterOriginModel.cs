using DmTool.Application.Characters;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterOrigin")]
public sealed record CharacterOriginModel(
    [property: ID("Character")] CharacterId CharacterId, CharacterCampaignModel Campaign, Instant TransferredAt)
{
    public static CharacterOriginModel From(CharacterOriginResponse origin) =>
        new(
            Domain.Characters.CharacterId.From(origin.CharacterId),
            CharacterCampaignModel.From(origin.Campaign),
            origin.TransferredAt);
}
