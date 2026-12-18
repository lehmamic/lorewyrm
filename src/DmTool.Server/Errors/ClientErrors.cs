using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain;

namespace DmTool.Server.Errors;

internal static class ClientErrors
{
    public static ClientError? Find(Exception? exception) =>
        exception switch
        {
            ResourceNotFoundException => new ClientError(ClientErrorKind.NotFound, exception.Message),
            AccessDeniedException => new ClientError(ClientErrorKind.Forbidden, exception.Message),
            DomainException or UseCaseException => new ClientError(ClientErrorKind.Invalid, exception.Message),
            _ => null,
        };
}
