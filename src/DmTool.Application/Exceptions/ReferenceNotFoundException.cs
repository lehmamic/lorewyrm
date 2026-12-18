namespace DmTool.Application.Exceptions;

public sealed class ReferenceNotFoundException(string message) : UseCaseException(message);
