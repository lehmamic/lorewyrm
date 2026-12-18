using Mediator;

namespace DmTool.Application.Characters.Queries.ListMyCharacters;

public sealed record ListMyCharactersQuery : IQuery<IReadOnlyList<CharacterResponse>>;
