using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record InstalledRulePlugin(RuleSystemId SystemId, PluginVersion Version, ApiVersion Api);
