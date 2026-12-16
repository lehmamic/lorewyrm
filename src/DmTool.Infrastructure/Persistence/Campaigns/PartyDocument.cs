namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record PartyDocument(string? Name, IReadOnlyList<string> PlannedPlayers);
