namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed class ContentPackRejectedException(IReadOnlyList<string> problems)
    : Exception($"The content pack was rejected, nothing was imported: {string.Join("; ", problems)}.")
{
    public IReadOnlyList<string> Problems { get; } = problems;
}
