using DmTool.Application.Authorization;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.RuleSystems.Queries.ListRuleSystems;

[AllowWithoutResourceAuthorization("The rule system catalog is the same public list for everyone.")]
public sealed class ListRuleSystemsQueryHandler : IQueryHandler<ListRuleSystemsQuery, IReadOnlyList<RuleSystemResponse>>
{
    public ValueTask<IReadOnlyList<RuleSystemResponse>> Handle(
        ListRuleSystemsQuery query, CancellationToken cancellationToken) =>
        ValueTask.FromResult<IReadOnlyList<RuleSystemResponse>>(
            [.. RuleSystemCatalog.All.Select(system => system.ToResponse())]);
}
