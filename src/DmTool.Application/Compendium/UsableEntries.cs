using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed class UsableEntries(ICompendiumRepository compendium, ICompendiumSourceAccess sourceAccess)
{
    internal async Task<IReadOnlyList<CompendiumEntry>> RequireAsync(
        Campaign campaign, IReadOnlyCollection<CompendiumEntryId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);
        var entries = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);

        return [.. ids.Select(id => Require(campaign, access, id, entries))];
    }

    private static CompendiumEntry Require(
        Campaign campaign, SourceAccess access, CompendiumEntryId id, Dictionary<CompendiumEntryId, CompendiumEntry> entries)
    {
        if (!entries.TryGetValue(id, out var entry))
        {
            throw new ReferenceNotFoundException($"The compendium entry {id} does not exist.");
        }

        if (entry.SystemId != campaign.RuleSystemId)
        {
            throw new InvalidInputException($"The compendium entry {id} does not belong to {campaign.RuleSystemId}.");
        }

        return entry.IsLocked(access)
            ? throw new ReferenceNotFoundException($"The book of the compendium entry {id} is not unlocked.")
            : entry;
    }
}
