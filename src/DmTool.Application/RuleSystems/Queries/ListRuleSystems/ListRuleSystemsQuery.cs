using Mediator;

namespace DmTool.Application.RuleSystems.Queries.ListRuleSystems;

public sealed record ListRuleSystemsQuery : IQuery<IReadOnlyList<RuleSystemResponse>>;
