using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Compendium;

public interface ICompendiumSourceAccess
{
    Task<SourceAccess> GetAsync(CancellationToken cancellationToken);
}
