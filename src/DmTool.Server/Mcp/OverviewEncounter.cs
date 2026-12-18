using DmTool.Application.Encounters;

namespace DmTool.Server.Mcp;

public sealed record OverviewEncounter(Guid Id, string Title, Guid? SceneId, Guid? SessionId)
{
    internal static OverviewEncounter From(EncounterResponse encounter) =>
        new(encounter.Id, encounter.Title, encounter.Scene?.Id, encounter.Session?.Id);
}
