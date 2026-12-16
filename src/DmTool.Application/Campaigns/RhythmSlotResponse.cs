using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Application.Campaigns;

public sealed record RhythmSlotResponse(IsoDayOfWeek Day, LocalTime Time, IReadOnlyList<MonthWeek> Weeks);
