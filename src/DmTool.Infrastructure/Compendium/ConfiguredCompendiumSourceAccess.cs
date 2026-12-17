using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Compendium;

internal sealed class ConfiguredCompendiumSourceAccess(CompendiumOptions options) : ICompendiumSourceAccess
{
    private readonly SourceAccess _access = new(options.UnlockedSources.ToHashSet(StringComparer.Ordinal));

    public Task<SourceAccess> GetAsync(CancellationToken cancellationToken) => Task.FromResult(_access);
}
