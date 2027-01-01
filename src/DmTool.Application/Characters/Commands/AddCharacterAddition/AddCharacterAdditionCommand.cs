using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.AddCharacterAddition;

// Way and RollTotal only for a kind whose rule plugin sets the terms of its entries
public sealed record AddCharacterAdditionCommand(
    CharacterId CharacterId,
    string KindId,
    string EntryId,
    string? Note,
    string? Way = null,
    int? RollTotal = null,
    string Locale = "en")
    : ICommand<CharacterAdditionAttemptResponse>;
