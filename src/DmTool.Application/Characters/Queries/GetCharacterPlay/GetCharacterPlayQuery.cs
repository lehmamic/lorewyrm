using DmTool.Application.Characters.Play;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterPlay;

public sealed record GetCharacterPlayQuery(CharacterId CharacterId, string Locale = "en")
    : IQuery<CharacterPlayResponse>, ICharacterMessage;
