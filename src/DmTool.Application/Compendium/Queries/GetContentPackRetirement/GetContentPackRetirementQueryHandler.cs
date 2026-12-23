using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetContentPackRetirement;

public sealed class GetContentPackRetirementQueryHandler(ContentPackRetirements retirements, IAuthorizationPolicy policy)
    : IQueryHandler<GetContentPackRetirementQuery, ContentPackRetirementResponse?>
{
    public async ValueTask<ContentPackRetirementResponse?> Handle(
        GetContentPackRetirementQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        return await retirements.PreviewAsync(query.PackId, cancellationToken);
    }
}
