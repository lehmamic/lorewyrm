using NodaTime;

namespace DmTool.Application.Cleanup;

public sealed record JournaledCleanup(Instant StartedAt, IReadOnlyList<CleanedUpItem> Items)
{
    public static readonly Duration UndoPeriod = Duration.FromMinutes(30);

    public static readonly Duration Retention = Duration.FromHours(1);

    public bool CanBeUndone(Instant now) => now < StartedAt + UndoPeriod;
}
