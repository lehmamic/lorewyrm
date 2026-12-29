using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.DeleteCharacter;

public sealed class DeleteCharacterCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterSecrets secrets,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DeleteCharacterCommand, CharacterId>
{
    public async ValueTask<CharacterId> Handle(DeleteCharacterCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeEditAsync(character, policy, cancellationToken);

        character.Delete(clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);
        await secrets.ExpireWithAsync(character);

        return character.Id;
    }
}
