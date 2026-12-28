using Mediator;

namespace DmTool.Application.Cleanup.Queries.ListRulePluginVersions;

public sealed record ListRulePluginVersionsQuery(string Locale) : IQuery<IReadOnlyList<RulePluginVersionResponse>>;
