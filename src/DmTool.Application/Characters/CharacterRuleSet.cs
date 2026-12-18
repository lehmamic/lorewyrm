using DmTool.Application.RulePlugins;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

public sealed record CharacterRuleSet(RuleSystemId SystemId, int Major, RulePlugin? Plugin)
{
    public RulePlugin RequirePlugin() => Plugin ?? throw new RulePluginMissingException(SystemId, Major);
}
