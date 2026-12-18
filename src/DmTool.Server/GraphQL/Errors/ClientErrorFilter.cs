using DmTool.Server.Errors;
using HotChocolate.Execution;

namespace DmTool.Server.GraphQL.Errors;

internal sealed class ClientErrorFilter : IErrorFilter
{
    public const string NotFoundCode = "NOT_FOUND";
    public const string ForbiddenCode = "FORBIDDEN";
    public const string InvalidCode = "INVALID";

    public IError OnError(IError error) =>
        ClientErrors.Find(error.Exception) is { } clientError
            ? error.WithMessage(clientError.Message).WithCode(CodeOf(clientError.Kind)).WithException(null)
            : error;

    private static string CodeOf(ClientErrorKind kind) =>
        kind switch
        {
            ClientErrorKind.NotFound => NotFoundCode,
            ClientErrorKind.Forbidden => ForbiddenCode,
            _ => InvalidCode,
        };
}
