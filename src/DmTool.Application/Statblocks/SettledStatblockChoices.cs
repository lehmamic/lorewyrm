using DmTool.Domain.Articles;

namespace DmTool.Application.Statblocks;

internal sealed record SettledStatblockChoices(
    IReadOnlyList<OfferedStatblockChoice> Offered, IReadOnlyList<NpcStatblockPick> Choices);
