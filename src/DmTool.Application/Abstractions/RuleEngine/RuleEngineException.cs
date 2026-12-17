namespace DmTool.Application.Abstractions.RuleEngine;

public sealed class RuleEngineException(
    RuleEngineFailure failure, string pluginId, string operation, string reason, Exception? innerException = null)
    : Exception($"Plugin {pluginId} ({operation}): {reason}", innerException)
{
    public RuleEngineFailure Failure { get; } = failure;

    public string PluginId { get; } = pluginId;

    public string Operation { get; } = operation;

    public string Reason { get; } = reason;
}
