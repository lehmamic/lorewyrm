using DmTool.Application.Campaigns;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("Rhythm")]
public sealed record RhythmModel(RhythmKind Kind, IReadOnlyList<RhythmSlotModel> Slots)
{
    public static RhythmModel From(RhythmResponse rhythm) =>
        new(rhythm.Kind, [.. rhythm.Slots.Select(slot => new RhythmSlotModel(slot.Day, slot.Time, slot.Weeks))]);
}
