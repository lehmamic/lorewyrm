using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.DiscardCharacterWorkflow;

public sealed class DiscardCharacterWorkflowCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DiscardCharacterWorkflowCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(
        DiscardCharacterWorkflowCommand command, CancellationToken cancellationToken)
    {
        var (character, _) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);

        character.DiscardWorkflow(clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
