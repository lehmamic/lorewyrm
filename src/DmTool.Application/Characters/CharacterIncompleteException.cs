using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters;

public sealed class CharacterIncompleteException(IReadOnlyList<string> messages)
    : UseCaseException(string.Join(" ", messages))
{
    public IReadOnlyList<string> Messages { get; } = messages;
}
