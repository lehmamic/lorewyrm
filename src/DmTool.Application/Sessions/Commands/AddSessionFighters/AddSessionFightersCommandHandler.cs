using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.AddSessionFighters;

public sealed class AddSessionFightersCommandHandler(
    SessionEditor editor,
    ICharacterRepository characters,
    IEncounterRepository encounters,
    EncounterReferences references,
    ContenderLoader contenderLoader,
    HazardContenderLoader hazardLoader,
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
            async (session, campaign, token) =>
            {
                var added = await LoadCharactersAsync(campaign, [.. command.CharacterIds.Distinct()], token);
                contenders =
                [
                    .. await contenderLoader.LoadAsync(
                        campaign,
                        added,
                        await references.ResolveNewAsync(campaign, command.Combatants, token),
                        command.Locale,
                        token),
                    .. await LoadHazardsAsync(command, session, campaign, added, token),
                ];
            },
            (session, now) => session.AddFighters(command.EncounterId, contenders, now),
            _ => Task.CompletedTask,
            cancellationToken);
    }

    private async Task<IReadOnlyList<Contender>> LoadHazardsAsync(
        AddSessionFightersCommand command,
        Session session,
        Campaign campaign,
        IReadOnlyList<Character> added,
        CancellationToken cancellationToken)
    {
        HazardId[] ids = [.. (command.HazardIds ?? []).Distinct()];
        if (ids.Length == 0)
        {
            return [];
        }

        var encounter = await encounters.LoadLiveAsync(command.EncounterId, cancellationToken);
        EncounterHazard[] hazards = [.. encounter.Hazards.Where(hazard => ids.Contains(hazard.Id))];
        if (encounter.CampaignId != campaign.Id || hazards.Length != ids.Length)
        {
            throw new ReferenceNotFoundException("The hazard is not part of this encounter.");
        }

        // The levels of everybody in the fight count, not only of those who join now.
        CharacterId[] standing =
        [
            .. (session.Run.Value.FindFight(command.EncounterId)?.Fighters ?? [])
                .Select(fighter => fighter.CharacterId).OfType<CharacterId>(),
        ];
        var others = await characters.FindByIdsAsync([.. standing.Except(added.Select(character => character.Id))], cancellationToken);

        return await hazardLoader.LoadAsync(campaign, hazards, [.. added, .. others], command.Locale, cancellationToken);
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
