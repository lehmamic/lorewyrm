using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterKeptChoices;

public sealed record GetCharacterKeptChoicesQuery(CharacterId CharacterId) : IQuery<string?>;
