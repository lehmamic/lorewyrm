namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed class RecentTasks<TKey, TValue>(int capacity)
    where TKey : notnull
{
    private readonly Lock _gate = new();
    private readonly Dictionary<TKey, LinkedListNode<(TKey Key, Task<TValue> Task)>> _nodes = [];
    private readonly LinkedList<(TKey Key, Task<TValue> Task)> _newestFirst = new();

    public Task<TValue> GetOrAdd(TKey key, Func<Task<TValue>> start)
    {
        lock (_gate)
        {
            if (_nodes.TryGetValue(key, out var known))
            {
                _newestFirst.Remove(known);
            }

            var task = known is { Value.Task: { IsFaulted: false, IsCanceled: false } running } ? running : start();
            _nodes[key] = _newestFirst.AddFirst((key, task));
            if (_nodes.Count > capacity)
            {
                _nodes.Remove(_newestFirst.Last!.Value.Key);
                _newestFirst.RemoveLast();
            }

            return task;
        }
    }
}
