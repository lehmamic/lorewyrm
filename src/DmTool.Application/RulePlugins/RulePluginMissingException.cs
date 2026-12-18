using DmTool.Application.Exceptions;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins;

public sealed class RulePluginMissingException(RuleSystemId systemId, int major)
    : UseCaseException($"No rule plugin for {systemId} (major version {major}) is installed.")
{
    public RuleSystemId SystemId { get; } = systemId;

    public int Major { get; } = major;
}
