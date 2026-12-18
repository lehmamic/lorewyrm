using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterParticipants;

public sealed class ChangeEncounterParticipantsCommandHandler(EncounterEditor editor, ICharacterRepository characters, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeEncounterParticipantsCommand, EncounterResponse>
{
    public async ValueTask<EncounterResponse> Handle(ChangeEncounterParticipantsCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.EncounterId,
            policy,
            EncounterParts.Participants,
            async (encounter, campaign, now) =>
            {
                await EnsureAvailableAsync(encounter, campaign, command.ParticipantIds ?? [], cancellationToken);
                encounter.ChangeParticipants(command.ParticipantIds, now);
            },
            cancellationToken);

    private async Task EnsureAvailableAsync(
        Encounter encounter, Campaign campaign, IReadOnlyList<CharacterId> wanted, CancellationToken cancellationToken)
    {
        CharacterId[] added = [.. wanted.Except(encounter.ParticipantIds ?? [])];
        if (added.Length == 0)
        {
            return;
        }

        var party = encounter.PartyAmong(await characters.ListByCampaignAsync(campaign.Id, cancellationToken));
        if (added.Except(party.Select(character => character.Id)).Any())
        {
            throw new ReferenceNotFoundException("A character does not play in this campaign.");
        }
    }
}
