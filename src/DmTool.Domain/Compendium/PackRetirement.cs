using NodaTime;

namespace DmTool.Domain.Compendium;

public sealed record PackRetirement(Instant RetiredAt, Instant? RestoredAt)
{
    public bool IsRetired => RestoredAt is null;

    public Instant ChangedAt => RestoredAt ?? RetiredAt;
}
