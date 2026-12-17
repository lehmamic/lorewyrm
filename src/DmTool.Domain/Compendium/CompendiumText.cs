namespace DmTool.Domain.Compendium;

public sealed record CompendiumText(string? Source, LocalizedText Name, LocalizedText? Description)
{
    public bool Restricted => Source is null;
}
