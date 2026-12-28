using DmTool.Domain.Articles;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Characters.Commands.AddNpcToGroup;

public sealed record AddNpcToGroupCommand(ArticleId ArticleId, UserId? OwnerId) : ICommand<CharacterResponse>;
