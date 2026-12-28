using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Articles;

public sealed record NpcStatblockData(
    string? EntryId = null,
    StatblockId? StatblockId = null,
    CharacterId? CharacterId = null,
    IReadOnlyList<NpcStatblockChoiceData>? Choices = null,
    bool DropsUnofferedChoices = false);
