namespace DmTool.Application.Exceptions;

public sealed class InvalidInputException(string message) : UseCaseException(message);
