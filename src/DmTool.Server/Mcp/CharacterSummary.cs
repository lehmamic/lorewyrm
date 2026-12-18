using DmTool.Application.Characters;
using DmTool.Domain.Characters;

namespace DmTool.Server.Mcp;

public sealed record CharacterSummary(
    Guid Id,
    string? Name,
    string RuleSystemId,
    int Level,
    CharacterStatus Status,
    Guid? OwnerId,
    string? OwnerName,
    CharacterCampaignResponse? CurrentCampaign,
    bool ViewerIsOwner)
{
    internal static CharacterSummary From(CharacterResponse character) =>
        new(
            character.Id,
            character.Name,
            character.RuleSystemId,
            character.Level,
            character.Status,
            character.OwnerId,
            character.OwnerName,
            character.CurrentCampaign,
            character.ViewerIsOwner);
}
