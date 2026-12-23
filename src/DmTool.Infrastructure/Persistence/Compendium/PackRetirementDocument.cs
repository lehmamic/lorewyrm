using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record PackRetirementDocument(Instant RetiredAt, Instant? RestoredAt)
{
    public static PackRetirementDocument From(PackRetirement retirement) => new(retirement.RetiredAt, retirement.RestoredAt);

    public PackRetirement ToRetirement() => new(RetiredAt, RestoredAt);
}
