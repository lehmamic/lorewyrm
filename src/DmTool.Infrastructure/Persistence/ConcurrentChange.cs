using DmTool.Application.Abstractions.Persistence;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence;

internal static class ConcurrentChange
{
    public static void ThrowIfNotMatched(ReplaceOneResult result)
    {
        if (result.MatchedCount == 0)
        {
            throw new ConcurrentChangeException();
        }
    }
}
