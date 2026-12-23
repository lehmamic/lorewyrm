using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.RuleSystems.Queries.ListRuleSystems;

[AllowWithoutResourceAuthorization("The rule systems are the same public list for everyone.")]
public sealed class ListRuleSystemsQueryHandler(RuleSystemDirectory ruleSystems)
    : IQueryHandler<ListRuleSystemsQuery, IReadOnlyList<RuleSystemResponse>>
{
    public async ValueTask<IReadOnlyList<RuleSystemResponse>> Handle(
        ListRuleSystemsQuery query, CancellationToken cancellationToken) =>
        [.. (await ruleSystems.LoadAsync(cancellationToken)).All.Select(system => system.ToResponse())];
}
