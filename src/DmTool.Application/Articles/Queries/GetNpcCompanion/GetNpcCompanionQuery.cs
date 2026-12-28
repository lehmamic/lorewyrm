using DmTool.Application.Characters;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Queries.GetNpcCompanion;

public sealed record GetNpcCompanionQuery(ArticleId ArticleId) : IQuery<CharacterResponse?>;
