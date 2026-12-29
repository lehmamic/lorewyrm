using DmTool.Domain.Compendium;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record PackRetirementDocument(
    Instant RetiredAt, Instant? RestoredAt, [property: BsonIgnoreIfNull] Instant? CleanedUpAt = null)
{
    public static PackRetirementDocument From(PackRetirement retirement) =>
        new(retirement.RetiredAt, retirement.RestoredAt, retirement.CleanedUpAt);

    public PackRetirement ToRetirement() => new(RetiredAt, RestoredAt, CleanedUpAt);
}
