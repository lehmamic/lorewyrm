namespace DmTool.Application.Abstractions.RuleEngine;

public sealed class RuleEngineException(
    RuleEngineFailure failure, string pluginId, string operation, string message, Exception? innerException = null)
    : Exception($"Plugin {pluginId} ({operation}): {message}", innerException)
{
    public RuleEngineFailure Failure { get; } = failure;

    public string PluginId { get; } = pluginId;

    public string Operation { get; } = operation;
}
