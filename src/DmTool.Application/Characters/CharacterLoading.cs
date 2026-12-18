using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

internal static class CharacterLoading
{
    public const string Resource = "character";

    public static async Task<Character> LoadLiveAsync(
        this ICharacterRepository characters, CharacterId id, CancellationToken cancellationToken) =>
        await characters.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } character
            ? character
            : throw new ResourceNotFoundException(Resource);

    public static async Task<Character> LoadAsync(
        this ICharacterRepository characters, CharacterId id, CancellationToken cancellationToken) =>
        await characters.FindByIdAsync(id, cancellationToken) ?? throw new ResourceNotFoundException(Resource);
}
