namespace DmTool.Application.Abstractions.Persistence;

public sealed class DuplicateUserException(string subject, Exception innerException)
    : Exception($"A user with the subject '{subject}' already exists.", innerException);
