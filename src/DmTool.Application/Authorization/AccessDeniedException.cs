namespace DmTool.Application.Authorization;

public sealed class AccessDeniedException(string message) : Exception(message);
