using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters;

public sealed class CharacterOptionLockedException(IReadOnlyList<string> options)
    : UseCaseException($"These options are not available to this character: {string.Join(", ", options)}.")
{
    public IReadOnlyList<string> Options { get; } = options;
}
