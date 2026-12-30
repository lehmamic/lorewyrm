using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.StartSessionFight;

public sealed class StartSessionFightCommandHandler(
    SessionEditor editor,
    IEncounterRepository encounters,
    ICharacterRepository characters,
    EncounterReferences references,
    ContenderLoader contenderLoader,
    HazardContenderLoader hazardLoader,
    IAuthorizationPolicy policy)
    : ICommandHandler<StartSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(StartSessionFightCommand command, CancellationToken cancellationToken)
    {
        IReadOnlyList<Contender> contenders = [];

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            async (campaign, token) =>
            {
                var encounter = await encounters.LoadLiveAsync(command.EncounterId, token);
                if (encounter.CampaignId != campaign.Id)
                {
                    throw new ReferenceNotFoundException("The encounter is not available in this campaign.");
                }

                var all = await characters.ListByCampaignAsync(campaign.Id, token);
                var party = ChooseCharacters(encounter, all, command.Selection?.Characters ?? []);
                contenders =
                [
                    .. await contenderLoader.LoadAsync(
                        campaign,
                        party,
                        [
                            .. ChooseCombatants(encounter.CombatantsBeside(all), command.Selection?.Combatants ?? []),
                            .. await references.ResolveNewAsync(campaign, command.Selection?.Added ?? [], token),
                        ],
                        command.Locale,
                        token),
                    .. await hazardLoader.LoadAsync(campaign, encounter.Hazards, party, command.Locale, token),
                ];
            },
            (session, now) =>
            {
                if (command.Selection is null)
                {
                    session.StartFight(command.EncounterId, contenders, now);
                }
                else
                {
                    session.StartNewFight(command.EncounterId, contenders, now);
                }
            },
            cancellationToken);
    }

    private static IReadOnlyList<Character> ChooseCharacters(
        Encounter encounter, IReadOnlyList<Character> characters, IReadOnlyList<FightCharacterChoiceData> choices)
    {
        var participants = encounter.ParticipantsAmong(characters).Select(character => character.Id).ToHashSet();

        return
        [
            .. encounter.PartyAmong(characters).Where(character =>
                choices.LastOrDefault(choice => choice.CharacterId == character.Id)?.TakesPart
                ?? participants.Contains(character.Id)),
        ];
    }

    private static IEnumerable<Combatant> ChooseCombatants(
        IReadOnlyList<Combatant> combatants, IReadOnlyList<FightCombatantChoiceData> choices) =>
        from combatant in combatants
        let quantity = choices.LastOrDefault(choice => choice.CombatantId == combatant.Id)?.Quantity ?? combatant.Quantity
        where quantity != 0
        select combatant.WithQuantity(quantity);
}
