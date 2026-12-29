using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Queries.GetCompendiumReferences;

public sealed class GetCompendiumReferencesQueryHandler(
    CompendiumUsage usage, ReferencingObjectDescriber describer, IAuthorizationPolicy policy)
    : IQueryHandler<GetCompendiumReferencesQuery, CompendiumReferencesResponse?>
{
    public async ValueTask<CompendiumReferencesResponse?> Handle(
        GetCompendiumReferencesQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        var content = await usage.LoadAsync(query.Locale, cancellationToken);
        return content.FindOrEntry(query.EntryId, query.PackId) is { } subject
            ? new CompendiumReferencesResponse(
                subject.Name,
                subject.EntryId,
                subject.PackId,
                subject.RemovedAt,
                await describer.DescribeAsync(content.ObjectsOf(subject), subject.EntryNames, policy, cancellationToken),
                content.ContentOf(subject),
                content.IsUsed(subject),
                content.ChoiceFor(subject))
            : null;
    }
}
