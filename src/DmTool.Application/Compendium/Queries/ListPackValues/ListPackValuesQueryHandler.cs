using System.Text.Json;
using DmTool.Application.Authorization;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.ListPackValues;

[AllowWithoutResourceAuthorization("Names of values are the same for everyone, as the labels of facets and the names of locked entries.")]
public sealed class ListPackValuesQueryHandler(ValueNameCatalog catalog)
    : IQueryHandler<ListPackValuesQuery, IReadOnlyList<PackValuesResponse>>
{
    public async ValueTask<IReadOnlyList<PackValuesResponse>> Handle(
        ListPackValuesQuery query, CancellationToken cancellationToken)
    {
        var names = await catalog.LoadAsync(query.SystemIds.Select(RuleSystemId.From), cancellationToken);

        return
        [
            .. names.Select(system => new PackValuesResponse(
                system.Key.Value,
                JsonSerializer.Serialize(system.Value.Labels.ToDictionary(
                    label => label.Key,
                    label => new Dictionary<string, IReadOnlyDictionary<string, string>> { ["label"] = label.Value.Texts },
                    StringComparer.Ordinal)))),
        ];
    }
}
