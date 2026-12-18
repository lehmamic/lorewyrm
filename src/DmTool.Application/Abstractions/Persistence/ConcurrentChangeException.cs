using DmTool.Application.Exceptions;

namespace DmTool.Application.Abstractions.Persistence;

public sealed class ConcurrentChangeException()
    : UseCaseException("Somebody else changed this in the meantime. Reload and try again.");
