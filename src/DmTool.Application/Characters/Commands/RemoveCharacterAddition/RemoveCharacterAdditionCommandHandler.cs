using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Commands.RemoveCharacterAddition;

public sealed class RemoveCharacterAdditionCommandHandler(CharacterAdditionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RemoveCharacterAdditionCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(RemoveCharacterAdditionCommand command, CancellationToken cancellationToken) =>
        await editor.ChangeAsync(
            command.CharacterId,
            command.EntryId,
            policy,
            (character, entry, _) => character.RecordedAdditions.Where(addition => addition.EntryId == entry),
            (character, entry, now) => character.RemoveAddition(entry, now),
            cancellationToken);
}
