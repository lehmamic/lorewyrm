using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.ChangeNpcLoot;

public sealed record ChangeNpcLootCommand(
    ArticleId ArticleId, IReadOnlyList<LootItemData> Add, IReadOnlyList<LootItemData> Remove)
    : ICommand<ArticleResponse>;
