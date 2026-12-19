using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.SetNpcStatblock;

public sealed record SetNpcStatblockCommand(ArticleId ArticleId, NpcStatblockData? Statblock) : ICommand<ArticleResponse>;
