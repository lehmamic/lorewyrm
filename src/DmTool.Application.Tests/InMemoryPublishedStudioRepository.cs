using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Tests;

internal sealed class InMemoryPublishedStudioRepository : IPublishedStudioRepository
{
    public PublishedStudio? Newest { get; set; }

    public PublishedStudio Has(string version, params string[] apis) =>
        Newest = new PublishedStudio(version, [.. apis.Select(ApiVersion.From)]);

    public Task<PublishedStudio?> FindAsync(CancellationToken cancellationToken) => Task.FromResult(Newest);

    public Task SaveAsync(PublishedStudio studio, CancellationToken cancellationToken)
    {
        Newest = studio;
        return Task.CompletedTask;
    }
}
