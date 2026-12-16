namespace DmTool.Application.Campaigns;

public sealed record PartyResponse(string? Name, IReadOnlyList<string> PlannedPlayers);
