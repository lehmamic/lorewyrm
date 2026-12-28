using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.AnswerNpcReturn;

public sealed record AnswerNpcReturnCommand(CharacterId CharacterId, bool Agrees) : ICommand<CharacterResponse?>;
