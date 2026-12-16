using DmTool.Domain.Campaigns;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed record RhythmSlotDocument(IsoDayOfWeek Day, LocalTime Time, IReadOnlyList<MonthWeek> Weeks);
