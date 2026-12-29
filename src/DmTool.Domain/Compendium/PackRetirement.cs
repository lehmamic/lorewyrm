using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed record PackRetirement(Instant RetiredAt, Instant? RestoredAt, Instant? CleanedUpAt = null)
{
    public bool IsRetired => RestoredAt is null;

    public bool CanBeRestored => IsRetired && CleanedUpAt is null;

    public Instant ChangedAt => RestoredAt ?? RetiredAt;
}
