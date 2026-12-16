using NodaTime;

namespace DmTool.Domain.Campaigns;

public sealed record RhythmSlot(IsoDayOfWeek Day, LocalTime Time, IReadOnlyList<MonthWeek> Weeks);
