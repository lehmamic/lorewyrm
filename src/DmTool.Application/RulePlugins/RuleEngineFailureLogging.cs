using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.RulePlugins;

public sealed partial class RuleEngineFailureLogging<TMessage, TResponse>(
    ILogger<RuleEngineFailureLogging<TMessage, TResponse>> logger)
    : IPipelineBehavior<TMessage, TResponse>
    where TMessage : IMessage
{
    public async ValueTask<TResponse> Handle(
        TMessage message, MessageHandlerDelegate<TMessage, TResponse> next, CancellationToken cancellationToken)
    {
        try
        {
            return await next(message, cancellationToken);
        }
        catch (RuleEngineException exception)
        {
            LogAborted(
                logger,
                exception,
                exception.PluginId,
                exception.PluginVersion,
                exception.Operation,
                exception.Failure,
                exception.Reason,
                (message as ICharacterMessage)?.CharacterId.Value);
            throw;
        }
    }

    [LoggerMessage(
        Level = LogLevel.Error,
        Message = "Rule plugin {PluginId} {PluginVersion} aborted {Operation} with {Failure}: {Reason} (character {CharacterId})")]
    private static partial void LogAborted(
        ILogger logger,
        Exception exception,
        string pluginId,
        string pluginVersion,
        string operation,
        RuleEngineFailure failure,
        string reason,
        Guid? characterId);
}
