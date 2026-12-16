using DmTool.Domain.Campaigns;

namespace DmTool.Application.Campaigns;

public sealed record RhythmData(RhythmKind Kind, IReadOnlyList<RhythmSlotData> Slots);
