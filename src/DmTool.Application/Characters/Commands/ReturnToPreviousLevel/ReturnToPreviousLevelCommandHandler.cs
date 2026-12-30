using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ReturnToPreviousLevel;

public sealed class ReturnToPreviousLevelCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ReturnToPreviousLevelCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(
        ReturnToPreviousLevelCommand command, CancellationToken cancellationToken)
    {
        var (character, _) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);

        CharacterState.EnsureIsOn(character.RequireDraft().State, command.Level);
        character.ReturnToPreviousLevel(clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
