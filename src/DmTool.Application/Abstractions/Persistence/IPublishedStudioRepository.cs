using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Abstractions.Persistence;

public interface IPublishedStudioRepository
{
    Task<PublishedStudio?> FindAsync(CancellationToken cancellationToken);

    Task SaveAsync(PublishedStudio studio, CancellationToken cancellationToken);
}
