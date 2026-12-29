using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterName;

public sealed class ChangeCharacterNameCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterNameCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(ChangeCharacterNameCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeEditAsync(character, policy, cancellationToken);

        character.Rename(command.Name, clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
