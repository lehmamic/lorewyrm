using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.ChangeEncounterParticipants;

public sealed record ChangeEncounterParticipantsCommand(EncounterId EncounterId, IReadOnlyList<CharacterId>? ParticipantIds) : ICommand<EncounterResponse>;
