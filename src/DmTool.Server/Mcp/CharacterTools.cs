using System.ComponentModel;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Application.Characters.Queries.ListMyCharacters;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class CharacterTools(IMediator mediator)
{
    [McpServerTool(Name = "list_my_characters", ReadOnly = true)]
    [Description("Lists the signed-in user's own characters of all rule systems with their level (0 until the creation is finished) and the campaign each plays in.")]
    public async Task<IReadOnlyList<CharacterSummary>> ListMyCharacters(CancellationToken cancellationToken) =>
        Summarize(await McpErrors.TranslateAsync(() => mediator.Send(new ListMyCharactersQuery(), cancellationToken)));

    [McpServerTool(Name = "list_campaign_characters", ReadOnly = true)]
    [Description("Lists the characters of a campaign with their level (0 until the creation is finished). Game masters get all of them. Players get their own and the finished ones of the other players, own ones first; viewerIsOwner tells them apart.")]
    public async Task<IReadOnlyList<CharacterSummary>> ListCampaignCharacters(
        [Description("The id of the campaign (a UUID).")] Guid campaignId, CancellationToken cancellationToken) =>
        Summarize(await McpErrors.TranslateAsync(() => mediator.Send(
            new ListCampaignCharactersQuery(CampaignId.From(campaignId)), cancellationToken)));

    [McpServerTool(Name = "get_character", ReadOnly = true)]
    [Description("Returns one character with its choices, calculated values and play values (hit points, resources, inventory, notes) as JSON. The notes of the player are in play.notes and, by the group ids of the sheet, in play.noteGroups; only the player and the game masters of the campaign get them. The character of another player can be read but not changed, see viewerCanEdit. play.inventoryOrder lists ids of the inventory in the order of the player, items it does not name follow. In the calculated inventory, states says which states an item offers and whether each is on, stateLocks why this character cannot switch one on. The result is large: for items, hit points and the main values use get_character_play, and change the character with the workflow and play tools. calculation.isOutOfDate true means the calculated values are from before the latest change; reading again after a minute tries to calculate them again.")]
    public async Task<CharacterResponse> GetCharacter(
        [Description("The id of the character (a UUID).")] Guid characterId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetCharacterQuery(CharacterId.From(characterId)), cancellationToken));

    private static CharacterSummary[] Summarize(IReadOnlyList<CharacterResponse> characters) =>
        [.. characters.Select(CharacterSummary.From)];
}
