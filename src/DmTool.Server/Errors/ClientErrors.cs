using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain;
using DmTool.Domain.Compendium;

namespace DmTool.Server.Errors;

internal static class ClientErrors
{
    public static ClientError? Find(Exception? exception) =>
        exception switch
        {
            ResourceNotFoundException => new ClientError(ClientErrorKind.NotFound, exception.Message),
            AccessDeniedException => new ClientError(ClientErrorKind.Forbidden, exception.Message),
            DomainException or UseCaseException => new ClientError(ClientErrorKind.Invalid, exception.Message),
            RuleEngineException aborted => OfAborted(aborted),
            _ => null,
        };

    private static ClientError OfAborted(RuleEngineException exception)
    {
        var name = exception.PluginName.GetValueOrDefault(LocalizedText.Fallback) ?? exception.PluginId;

        return new ClientError(
            ClientErrorKind.RulePluginFailed,
            $"The rule plugin {name} {exception.PluginVersion} {OutcomeOf(exception.Failure)} Nothing was changed.")
        {
            Plugin = new FailedPlugin(exception.PluginId, exception.PluginVersion, exception.PluginName),
        };
    }

    private static string OutcomeOf(RuleEngineFailure failure) => failure switch
    {
        RuleEngineFailure.UnsupportedOperation => "does not support this.",
        RuleEngineFailure.MissingEntry => "could not find an entry that it needs. Check the ids of the entries.",
        _ => "could not finish the check. This is not because of your input.",
    };
}
