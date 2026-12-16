using DmTool.Domain;

namespace DmTool.Server.GraphQL.Errors;

public sealed class ValidationError(DomainException exception)
{
    public string Message => exception.Message;
}
