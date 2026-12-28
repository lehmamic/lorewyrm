using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.AddSessionFighters;

public sealed class AddSessionFightersCommandHandler(
    SessionEditor editor,
    ICharacterRepository characters,
    EncounterReferences references,
    ContenderLoader contenderLoader,
    IAuthorizationPolicy policy)
    : ICommandHandler<AddSessionFightersCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(AddSessionFightersCommand command, CancellationToken cancellationToken)
    {
        IReadOnlyList<Contender> contenders = [];

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            async (campaign, token) => contenders = await contenderLoader.LoadAsync(
                campaign,
                await LoadCharactersAsync(campaign, [.. command.CharacterIds.Distinct()], token),
                await references.ResolveNewAsync(campaign, command.Combatants, token),
                command.Locale,
                token),
            (session, now) => session.AddFighters(command.EncounterId, contenders, now),
            cancellationToken);
    }

    private async Task<IReadOnlyList<Character>> LoadCharactersAsync(
        Campaign campaign, CharacterId[] ids, CancellationToken cancellationToken)
    {
        Character[] found =
        [
            .. (await characters.FindByIdsAsync(ids, cancellationToken))
                .Where(character => character.PlaysIn(campaign.Id) && character.NpcArticleId is null),
        ];

        return found.Length == ids.Length
            ? found
            : throw new ReferenceNotFoundException("A character does not play in this campaign.");
    }
}
