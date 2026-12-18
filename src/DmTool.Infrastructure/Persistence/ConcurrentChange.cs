using DmTool.Domain;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence;

internal static class ConcurrentChange
{
    public static void ThrowIfNotMatched(ReplaceOneResult result)
    {
        if (result.MatchedCount == 0)
        {
            throw new DomainException("Somebody else changed this in the meantime. Reload and try again.");
        }
    }
}
