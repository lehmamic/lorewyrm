using System.Collections.Concurrent;
using MongoDB.Bson;
using MongoDB.Driver.Core.Configuration;
using MongoDB.Driver.Core.Events;

namespace DmTool.IntegrationTests.Persistence;

// Counts the uncompressed bytes of the answers, so the numbers do not depend on the compression of the connection.
public sealed class CollectionTraffic(string collection)
{
    private readonly ConcurrentDictionary<int, bool> _pending = new();
    private long _bytes;

    public void Subscribe(ClusterBuilder cluster) =>
        cluster
            .Subscribe<CommandStartedEvent>(started =>
            {
                if (IsReadOf(started.CommandName, started.Command))
                {
                    _pending[started.RequestId] = true;
                }
            })
            .Subscribe<CommandSucceededEvent>(succeeded =>
            {
                if (_pending.TryRemove(succeeded.RequestId, out _))
                {
                    Interlocked.Add(ref _bytes, succeeded.Reply.ToBson().Length);
                }
            })
            .Subscribe<CommandFailedEvent>(failed => _pending.TryRemove(failed.RequestId, out _));

    public async Task<long> MeasureAsync(Func<Task> action)
    {
        var before = Interlocked.Read(ref _bytes);
        await action();
        return Interlocked.Read(ref _bytes) - before;
    }

    private bool IsReadOf(string command, BsonDocument body) =>
        command switch
        {
            "find" or "aggregate" => body[command] == collection,
            "getMore" => body["collection"] == collection,
            _ => false,
        };
}
