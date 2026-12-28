using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.MarkSessionFightLoot;

public sealed record MarkSessionFightLootCommand(
    SessionId SessionId,
    EncounterId EncounterId,
    IReadOnlyList<LootMarkData> Marks) : ICommand<SessionResponse>;
