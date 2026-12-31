using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Characters.Commands.RestoreCharacterAddition;

public sealed class RestoreCharacterAdditionCommandHandler(CharacterAdditionEditor editor, IAuthorizationPolicy policy)
    : ICommandHandler<RestoreCharacterAdditionCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(RestoreCharacterAdditionCommand command, CancellationToken cancellationToken) =>
        await editor.ChangeAsync(
            command.CharacterId,
            command.EntryId,
            policy,
            (character, entry, now) => character.FindRestorableAdditions(entry, now).Select(removed => removed.Addition),
            (character, entry, now) => character.RestoreAddition(entry, now),
            cancellationToken);
}
