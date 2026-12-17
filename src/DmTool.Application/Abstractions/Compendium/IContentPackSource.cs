namespace DmTool.Application.Abstractions.Compendium;

public interface IContentPackSource
{
    Task<IReadOnlyList<ContentPackBundle>> ListAsync(CancellationToken cancellationToken);
}
