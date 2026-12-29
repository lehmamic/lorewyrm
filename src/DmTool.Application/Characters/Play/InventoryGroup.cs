namespace DmTool.Application.Characters.Play;

// The copies of one item with the marks of single copies: equipped and each state that is on
internal sealed class InventoryGroup
{
    public List<InventoryEntry> Stored { get; } = [];

    public int Total { get; set; }

    public SortedDictionary<int, HashSet<string>> Marked { get; } = [];
}
