using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.SetEncounterPlayed;

public sealed record SetEncounterPlayedCommand(EncounterId EncounterId, bool IsPlayed) : ICommand<EncounterResponse>;
