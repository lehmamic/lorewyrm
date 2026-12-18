using DmTool.Application.Characters;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using DmTool.Server.GraphQL.RuleSystems;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("Character")]
public sealed record CharacterModel(
    CharacterId Id,
    string RuleSystemId,
    RuleSystemModel RuleSystem,
    string? Name,
    [property: GraphQLDescription("Other names the character is known by; mentions of them are linked.")] IReadOnlyList<string> Aliases,
    CharacterStatusModel Status,
    string? State,
    WorkflowDraftModel? Draft,
    [property: GraphQLDescription("The player of the character. Null when it belongs to the campaign.")]
    CharacterOwnerModel? Owner,
    CharacterCampaignModel? CurrentCampaign,
    [property: GraphQLDescription("The campaigns of the character, oldest first, as far as the viewer may see them.")]
    IReadOnlyList<CampaignAssignmentModel> Assignments,
    [property: GraphQLDescription("Where the character was copied from when it was transferred.")]
    CharacterOriginModel? Origin,
    bool ViewerCanEdit,
    bool ViewerIsOwner,
    bool ViewerCanChangeOwner,
    Instant CreatedAt,
    Instant? UpdatedAt)
{
    public static CharacterModel From(CharacterResponse character) =>
        new(
            CharacterId.From(character.Id),
            character.RuleSystemId,
            RuleSystemModel.From(character.RuleSystem),
            character.Name,
            character.Aliases,
            character.Status.ToModel(),
            character.State,
            character.Draft is { } draft ? WorkflowDraftModel.From(draft) : null,
            character.OwnerId is { } owner ? new CharacterOwnerModel(UserId.From(owner), character.OwnerName) : null,
            character.CurrentCampaign is { } campaign ? CharacterCampaignModel.From(campaign) : null,
            [.. character.Assignments.Select(CampaignAssignmentModel.From)],
            character.Origin is { } origin ? CharacterOriginModel.From(origin) : null,
            character.ViewerCanEdit,
            character.ViewerIsOwner,
            character.ViewerCanChangeOwner,
            character.CreatedAt,
            character.UpdatedAt);

    [ID("Campaign")]
    [GraphQLDeprecated("Use currentCampaign. Fails for a character without a campaign.")]
    public CampaignId GetCampaignId() =>
        CurrentCampaign?.CampaignId ?? throw new GraphQLException("The character does not play in a campaign.");
}
