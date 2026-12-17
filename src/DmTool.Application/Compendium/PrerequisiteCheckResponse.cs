namespace DmTool.Application.Compendium;

public sealed record PrerequisiteCheckResponse(string EntryId, bool Found, bool Met, IReadOnlyList<UnmetPrerequisiteResponse> Unmet);
