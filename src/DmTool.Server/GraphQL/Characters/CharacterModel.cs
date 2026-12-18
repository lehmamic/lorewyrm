using DmTool.Application.Characters;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("Character")]
public sealed record CharacterModel(
    CharacterId Id,
    [property: ID("Campaign")] CampaignId CampaignId,
    string RuleSystemId,
    string? Name,
    CharacterStatus Status,
    string? State,
    WorkflowDraftModel? Draft,
    bool ViewerCanEdit,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public static CharacterModel From(CharacterResponse character) =>
        new(
            CharacterId.From(character.Id),
            CampaignId.From(character.CampaignId),
            character.RuleSystemId,
            character.Name,
            character.Status,
            character.State,
            character.Draft is { } draft ? WorkflowDraftModel.From(draft) : null,
            character.ViewerCanEdit,
            character.CreatedAt,
            character.UpdatedAt);
}
