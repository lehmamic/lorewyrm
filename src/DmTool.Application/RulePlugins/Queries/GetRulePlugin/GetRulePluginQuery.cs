using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetRulePlugin;

public sealed record GetRulePluginQuery(string SystemId, string Version) : IQuery<RulePluginResponse?>;
