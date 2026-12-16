using DmTool.Domain.Campaigns;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record RhythmDocument(RhythmKind Kind, IReadOnlyList<RhythmSlotDocument> Slots);
