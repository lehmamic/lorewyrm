using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumEntries;

public sealed record GetCompendiumEntriesQuery(IReadOnlyList<string> Ids, string Locale = "en")
    : IQuery<IReadOnlyList<CompendiumEntryResponse>>
{
    public const int MaxIds = 200;
}
