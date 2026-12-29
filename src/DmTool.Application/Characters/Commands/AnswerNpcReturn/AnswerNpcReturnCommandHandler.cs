using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.AnswerNpcReturn;

public sealed class AnswerNpcReturnCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    NpcReturn npcReturn,
    CharacterResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AnswerNpcReturnCommand, CharacterResponse?>
{
    public async ValueTask<CharacterResponse?> Handle(AnswerNpcReturnCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(character, policy, cancellationToken);

        var now = clock.GetCurrentInstant();
        if (command.Agrees)
        {
            await npcReturn.SaveAsync(
                character, () => character.AnswerNpcReturn(currentUser.Id, agrees: true, now), now, cancellationToken);
        }
        else
        {
            character.AnswerNpcReturn(currentUser.Id, agrees: false, now);
            await characters.UpdateAsync(character, cancellationToken);
        }

        return access.CanEdit(character, campaign, policy)
            ? await responses.CreateAsync(character, cancellationToken)
            : null;
    }
}
