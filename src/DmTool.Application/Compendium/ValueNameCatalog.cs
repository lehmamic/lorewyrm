using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

public sealed class ValueNameCatalog(IContentPackRepository packs)
{
    internal async Task<IReadOnlyDictionary<RuleSystemId, PackValueNames>> LoadAsync(
        IEnumerable<RuleSystemId> systemIds, CancellationToken cancellationToken)
    {
        var installed = await packs.ListAsync(cancellationToken);
        return systemIds.Distinct().ToDictionary(
            system => system, system => PackValueNames.Of(installed.Where(pack => pack.SystemId == system)));
    }

    internal async Task<PackValueNames> LoadAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        (await LoadAsync([systemId], cancellationToken))[systemId];
}
