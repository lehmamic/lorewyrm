using DmTool.Application.Authorization;
using HotChocolate.Execution;

namespace DmTool.Server.GraphQL.Errors;

internal sealed class AuthorizationErrorFilter : IErrorFilter
{
    public const string NotFoundCode = "NOT_FOUND";
    public const string ForbiddenCode = "FORBIDDEN";

    public IError OnError(IError error) =>
        error.Exception switch
        {
            ResourceNotFoundException exception =>
                error.WithMessage(exception.Message).WithCode(NotFoundCode).WithException(null),
            AccessDeniedException exception =>
                error.WithMessage(exception.Message).WithCode(ForbiddenCode).WithException(null),
            _ => error,
        };
}
