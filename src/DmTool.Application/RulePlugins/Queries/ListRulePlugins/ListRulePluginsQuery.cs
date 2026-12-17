using Mediator;

namespace DmTool.Application.RulePlugins.Queries.ListRulePlugins;

public sealed record ListRulePluginsQuery : IQuery<IReadOnlyList<RulePluginResponse>>;
