using System.Text.Json;
using Mediator;

namespace DmTool.Application.Compendium.Queries.CheckPrerequisites;

public sealed record CheckPrerequisitesQuery(IReadOnlyList<string> EntryIds, JsonElement Character)
    : IQuery<IReadOnlyList<PrerequisiteCheckResponse>>
{
    public const int MaxIds = 200;
}
