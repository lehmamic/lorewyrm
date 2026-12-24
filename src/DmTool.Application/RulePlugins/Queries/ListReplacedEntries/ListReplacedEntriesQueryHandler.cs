using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.ListReplacedEntries;

[AllowWithoutResourceAuthorization("The ids of entries are the same public list for everyone, also those of locked books; no text or rules are returned.")]
public sealed class ListReplacedEntriesQueryHandler(IRulePluginRepository plugins, EntryReplacementCatalog replacements)
    : IQueryHandler<ListReplacedEntriesQuery, IReadOnlyList<EntryReplacementResponse>>
{
    public async ValueTask<IReadOnlyList<EntryReplacementResponse>> Handle(
        ListReplacedEntriesQuery query, CancellationToken cancellationToken)
    {
        if (!RuleSystemId.TryFrom(query.SystemId, out var systemId)
            || !PluginVersion.TryFrom(query.Version, out var version)
            || await plugins.FindByIdAsync(RulePluginId.For(systemId, version), cancellationToken) is not { } plugin)
        {
            return [];
        }

        return
        [
            .. (await replacements.LoadAsync(systemId, plugin, cancellationToken)).Effective
                .Select(pair => new EntryReplacementResponse(pair.From.Value, pair.To.Value)),
        ];
    }
}
