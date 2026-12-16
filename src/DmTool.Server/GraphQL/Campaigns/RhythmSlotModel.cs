using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("RhythmSlot")]
public sealed record RhythmSlotModel(IsoDayOfWeek Day, LocalTime Time, IReadOnlyList<MonthWeek> Weeks);
