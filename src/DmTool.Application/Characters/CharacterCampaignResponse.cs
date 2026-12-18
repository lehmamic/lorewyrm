namespace DmTool.Application.Characters;

public sealed record CharacterCampaignResponse(Guid Id, string? Name, bool ViewerCanOpen);
