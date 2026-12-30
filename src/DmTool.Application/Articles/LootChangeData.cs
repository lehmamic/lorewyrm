using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Articles;

internal sealed record LootChangeData(
    IReadOnlyList<LootItem> Added,
    IReadOnlyList<LootItem> Removed,
    Func<CompendiumEntryId, CompendiumEntryId> CurrentId);
