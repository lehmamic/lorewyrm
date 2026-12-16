using DmTool.Domain.Campaigns;

namespace DmTool.Application.Campaigns;

public sealed record RhythmResponse(RhythmKind Kind, IReadOnlyList<RhythmSlotResponse> Slots);
