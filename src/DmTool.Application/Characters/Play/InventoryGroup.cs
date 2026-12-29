namespace DmTool.Application.Characters.Play;

internal sealed class InventoryGroup
{
    public List<InventoryEntry> Stored { get; } = [];

    public int Total { get; set; }

    public SortedDictionary<int, HashSet<string>> Marked { get; } = [];
}
