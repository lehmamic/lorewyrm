namespace DmTool.Domain.Articles;

public static class LootChange
{
    // Relative, so that changes made meanwhile stay: takes out the last match of each removed one, then appends.
    public static IReadOnlyList<T> Apply<T, TKey>(
        IReadOnlyList<T> current, IEnumerable<TKey> remove, Func<T, TKey> keyOf, IEnumerable<T> add)
        where TKey : notnull
    {
        List<T> loot = [.. current];
        foreach (var removed in remove)
        {
            var index = loot.FindLastIndex(item => keyOf(item).Equals(removed));
            if (index >= 0)
            {
                loot.RemoveAt(index);
            }
        }

        loot.AddRange(add);
        return loot;
    }
}
