namespace DmTool.Domain.Articles;

public sealed record NpcStatblockPick(string Choice, IReadOnlyList<string> Options)
{
    public bool Equals(NpcStatblockPick? other) =>
        other is not null && Choice == other.Choice && Options.SequenceEqual(other.Options);

    public override int GetHashCode() => HashCode.Combine(Choice, Options.Count);
}
