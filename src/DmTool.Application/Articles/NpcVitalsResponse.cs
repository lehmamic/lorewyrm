using DmTool.Application.Sessions;

namespace DmTool.Application.Articles;

public sealed record NpcVitalsResponse(
    int? MaximumHitPoints, int Damage, int TemporaryHitPoints, IReadOnlyList<FighterConditionResponse> Conditions);
