using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.RestoreCharacter;

public sealed class RestoreCharacterCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(RestoreCharacterCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeAsync(character, policy, cancellationToken);

        character.Restore(clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return character.ToResponse(viewerCanEdit: true);
    }
}
