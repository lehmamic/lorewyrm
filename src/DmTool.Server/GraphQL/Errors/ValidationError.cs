using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain;

namespace DmTool.Server.GraphQL.Errors;

// Hot Chocolate matches the exact exception type, so a constructor for the base type never applies.
public sealed class ValidationError
{
    public ValidationError(DomainException exception) => Message = exception.Message;

    public ValidationError(InvalidInputException exception) => Message = exception.Message;

    public ValidationError(ReferenceNotFoundException exception) => Message = exception.Message;

    public ValidationError(ConflictException exception) => Message = exception.Message;

    public ValidationError(RulePluginMissingException exception) => Message = exception.Message;

    public ValidationError(CharacterIncompleteException exception) => Message = exception.Message;

    public ValidationError(CharacterOptionLockedException exception) => Message = exception.Message;

    public ValidationError(ConcurrentChangeException exception) => Message = exception.Message;

    public string Message { get; }
}
