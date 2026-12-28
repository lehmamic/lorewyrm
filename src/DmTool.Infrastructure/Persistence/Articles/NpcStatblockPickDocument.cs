using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record NpcStatblockPickDocument(string Choice, IReadOnlyList<string> Options)
{
    public static NpcStatblockPickDocument From(NpcStatblockPick pick) => new(pick.Choice, pick.Options);

    public NpcStatblockPick ToPick() => new(Choice, Options);
}
