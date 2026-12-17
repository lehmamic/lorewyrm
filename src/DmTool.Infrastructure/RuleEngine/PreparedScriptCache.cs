namespace DmTool.Infrastructure.RuleEngine;

internal sealed class PreparedScriptCache<TKey, TValue>(int capacity)
    where TKey : notnull
{
    private readonly Dictionary<TKey, LinkedListNode<(TKey Key, TValue Value)>> _nodes = [];
    private readonly LinkedList<(TKey Key, TValue Value)> _recency = [];
    private readonly Lock _gate = new();

    public int Count
    {
        get
        {
            lock (_gate)
            {
                return _nodes.Count;
            }
        }
    }

    public bool Contains(TKey key)
    {
        lock (_gate)
        {
            return _nodes.ContainsKey(key);
        }
    }

    public TValue GetOrAdd(TKey key, Func<TKey, TValue> create)
    {
        lock (_gate)
        {
            if (_nodes.TryGetValue(key, out var existing))
            {
                _recency.Remove(existing);
                _recency.AddFirst(existing);
                return existing.Value.Value;
            }
        }

        var value = create(key);

        lock (_gate)
        {
            if (_nodes.TryGetValue(key, out var raced))
            {
                return raced.Value.Value;
            }

            _nodes[key] = _recency.AddFirst((key, value));
            while (_nodes.Count > Math.Max(capacity, 1))
            {
                var oldest = _recency.Last!;
                _recency.RemoveLast();
                _nodes.Remove(oldest.Value.Key);
            }

            return value;
        }
    }
}
