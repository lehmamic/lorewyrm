namespace DmTool.Application.Abstractions.RuleEngine;

public sealed class RuleEngineException(
    RuleEngineFailure failure, RulePluginScript plugin, string operation, string reason, Exception? innerException = null)
    : Exception($"Plugin {plugin.Id} ({operation}): {reason}", innerException)
{
    public RuleEngineFailure Failure { get; } = failure;

    public string PluginId { get; } = plugin.Id;

    public string PluginVersion { get; } = plugin.Version;

    public IReadOnlyDictionary<string, string> PluginName { get; } = plugin.Name;

    public string Operation { get; } = operation;

    public string Reason { get; } = reason;
}
