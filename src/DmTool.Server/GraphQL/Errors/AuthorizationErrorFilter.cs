using DmTool.Application.Authorization;
using DmTool.Domain;
using HotChocolate.Execution;

namespace DmTool.Server.GraphQL.Errors;

internal sealed class AuthorizationErrorFilter : IErrorFilter
{
    public const string NotFoundCode = "NOT_FOUND";
    public const string ForbiddenCode = "FORBIDDEN";
    public const string InvalidCode = "INVALID";

    public IError OnError(IError error) =>
        error.Exception switch
        {
            ResourceNotFoundException exception =>
                error.WithMessage(exception.Message).WithCode(NotFoundCode).WithException(null),
            AccessDeniedException exception =>
                error.WithMessage(exception.Message).WithCode(ForbiddenCode).WithException(null),
            DomainException exception =>
                error.WithMessage(exception.Message).WithCode(InvalidCode).WithException(null),
            _ => error,
        };
}
