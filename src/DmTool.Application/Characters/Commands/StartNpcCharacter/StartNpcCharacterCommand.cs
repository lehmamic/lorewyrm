using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Characters.Commands.StartNpcCharacter;

public sealed record StartNpcCharacterCommand(ArticleId ArticleId) : ICommand<CharacterResponse>;
