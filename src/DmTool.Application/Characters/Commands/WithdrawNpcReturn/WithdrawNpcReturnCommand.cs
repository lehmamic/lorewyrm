using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.WithdrawNpcReturn;

public sealed record WithdrawNpcReturnCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
