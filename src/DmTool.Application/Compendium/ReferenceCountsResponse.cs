namespace DmTool.Application.Compendium;

public sealed record ReferenceCountsResponse(
    int Characters, int Statblocks, int Loot, int Encounters, int MarkdownLinks, int Compendium = 0)
{
    public int Total => Characters + Statblocks + Loot + Encounters + MarkdownLinks + Compendium;
}
