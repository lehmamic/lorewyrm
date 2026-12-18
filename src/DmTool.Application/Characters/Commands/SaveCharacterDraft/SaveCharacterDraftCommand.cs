using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.SaveCharacterDraft;

public sealed record SaveCharacterDraftCommand(CharacterId CharacterId, string StepId, string State, string? Name) : ICommand<CharacterResponse>;
