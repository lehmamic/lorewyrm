using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;
using DmTool.Server.GraphQL.Campaigns;
using DmTool.Server.GraphQL.Migrations;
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
    [property: GraphQLDescription("JSON, CharacterPlay of the plugin API: hit points, used resources, inventory and notes. Only the owner and the game masters get the notes.")]
    string? Play,
    CharacterCalculationModel? Calculation,
    [property: ID("Article")]
    [property: GraphQLDescription("The article of the NPC this character belongs to.")]
    ArticleId? NpcArticleId,
    Instant CreatedAt,
    Instant? UpdatedAt,
    [property: GraphQLDescription("The version of the rule plugin the values belong to. Send it back when saving an edit.")]
    string StateVersion,
    MigrationHoldModel? MigrationHold,
    [property: GraphQLDescription("The pictures of the character, read at /images/<id>.")] CharacterImagesModel Images,
    [property: GraphQLDescription("The rule options its campaign has set; every other option has the default of the plugin.")]
    IReadOnlyList<RuleOptionSettingModel> RuleOptions,
    IReadOnlyList<CharacterAdditionModel> Additions,
    [property: GraphQLDescription("Which additions of the character the viewer may change.")]
    CharacterAdditionAccessModel ViewerAdditionAccess,
    [property: GraphQLDeprecated("Use viewerAdditionAccess. True only for ALL.")]
    bool ViewerCanChangeAdditions,
    [property: GraphQLDescription("An NPC that accompanies the group. It keeps its article.")]
    bool IsCompanion,
    [property: ID("Article")]
    [property: GraphQLDescription("The article of the NPC that accompanies the group, when the viewer may open it.")]
    ArticleId? CompanionArticleId,
    [property: GraphQLDescription("When the game master asked the player to give the character back as an NPC. Null without an open request.")]
    Instant? NpcReturnRequestedAt,
    bool ViewerCanMakeNpc,
    [property: GraphQLDescription("The viewer is a game master of the campaign the character plays in.")]
    bool ViewerIsGameMaster)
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
            character.Play,
            character.Calculation is { } calculation ? CharacterCalculationModel.From(calculation) : null,
            character.NpcArticleId is { } article ? ArticleId.From(article) : null,
            character.CreatedAt,
            character.UpdatedAt,
            character.StateVersion,
            MigrationHoldModel.From(character.MigrationHold),
            CharacterImagesModel.From(character.Images),
            [.. character.RuleOptions.Select(RuleOptionSettingModel.From)],
            [.. character.Additions.Select(CharacterAdditionModel.From)],
            character.ViewerAdditionAccess.ToModel(),
            character.ViewerAdditionAccess == CharacterAdditionAccess.All,
            character.IsCompanion,
            character.CompanionArticleId is { } companion ? ArticleId.From(companion) : null,
            character.NpcReturnRequestedAt,
            character.ViewerCanMakeNpc,
            character.ViewerIsGameMaster);

    [ID("Campaign")]
    [GraphQLDeprecated("Use currentCampaign. Fails for a character without a campaign.")]
    public CampaignId GetCampaignId() =>
        CurrentCampaign?.CampaignId ?? throw new InvalidInputException("The character does not play in a campaign.");
}
