using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public interface ICompendiumEntryReader
{
    Task<IReadOnlyList<CompendiumEntry>> FindByIdsAsync(
        IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken);

    Task<CompendiumReplacements> ListReplacementsAsync(
        RuleSystemId systemId, IReadOnlyCollection<CompendiumEntryId> alsoReplaced, CancellationToken cancellationToken);
}
