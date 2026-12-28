using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Application.Sessions.Commands.ChangeSessionFight;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

public sealed class CurrentConditions(EntryReplacementCatalog replacements, RulePluginSelection plugins)
{
    internal static IReadOnlyList<FighterCondition> Parse(IReadOnlyList<FighterConditionData> conditions) =>
    [
        .. conditions.Select(condition =>
            new FighterCondition(CompendiumEntryIds.Parse([condition.EntryId], 1)[0], condition.Level)),
    ];

    // Returns how to rename the conditions among these to the current ids of their entries.
    internal async Task<Func<IReadOnlyList<FighterCondition>, IReadOnlyList<FighterCondition>>> LoadAsync(
        Campaign campaign, IEnumerable<FighterCondition> conditions, CancellationToken cancellationToken)
    {
        CompendiumEntryId[] sent = [.. conditions.Select(condition => condition.EntryId).Distinct()];
        if (sent.Length == 0)
        {
            return unchanged => unchanged;
        }

        var plugin = await plugins.ResolveMajorAsync(campaign.RuleSystemId, campaign.RuleSystemMajor, cancellationToken);
        var current = new Dictionary<CompendiumEntryId, CompendiumEntryId>();
        foreach (var id in sent)
        {
            current[id] = (await replacements.LoadAsync(id.SystemId, plugin, cancellationToken)).Resolve(id);
        }

        return renamed => Merge(renamed, current);
    }

    private static IReadOnlyList<FighterCondition> Merge(
        IReadOnlyList<FighterCondition> conditions, Dictionary<CompendiumEntryId, CompendiumEntryId> current)
    {
        var keptAs = new Dictionary<CompendiumEntryId, CompendiumEntryId>();
        foreach (var sent in conditions.Select(condition => condition.EntryId).OrderByDescending(id => current[id] == id))
        {
            keptAs.TryAdd(current[sent], sent);
        }

        return
        [
            .. conditions
                .Where(condition => keptAs[current[condition.EntryId]] == condition.EntryId)
                .Select(condition => condition with { EntryId = current[condition.EntryId] }),
        ];
    }
}
