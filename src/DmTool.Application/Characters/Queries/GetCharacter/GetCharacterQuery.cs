using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacter;

public sealed record GetCharacterQuery(CharacterId CharacterId) : IQuery<CharacterResponse>;
