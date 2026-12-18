namespace DmTool.Application.Exceptions;

public sealed class ConflictException(string message) : UseCaseException(message);
