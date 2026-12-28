using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions.Commands.MarkSessionFightLoot;

public sealed record LootMarkData(
    FighterId FighterId,
    string? EntryId,
    string? Text,
    int Number,
    IReadOnlyList<int>? Rolls,
    bool IsHandedOut,
    CharacterId? CharacterId);
