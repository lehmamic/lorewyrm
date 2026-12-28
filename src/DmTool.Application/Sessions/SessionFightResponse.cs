using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionFightResponse(
    
    Guid EncounterId,
    int Round,
    Guid? ActiveFighterId,
    IReadOnlyList<FighterResponse> Fighters,
    Instant? EndedAt,
    IReadOnlyList<LootMarkResponse> LootMarks,
    IReadOnlyList<FighterResponse> RemovedFighters);
