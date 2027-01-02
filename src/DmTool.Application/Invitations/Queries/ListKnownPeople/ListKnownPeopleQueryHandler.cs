using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Invitations.Queries.ListKnownPeople;

[AllowWithoutResourceAuthorization("Returns only people who share a campaign or world with the caller, or everyone to an administrator.")]
public sealed class ListKnownPeopleQueryHandler(KnownPeople knownPeople)
    : IQueryHandler<ListKnownPeopleQuery, IReadOnlyList<KnownPersonResponse>>
{
    public async ValueTask<IReadOnlyList<KnownPersonResponse>> Handle(ListKnownPeopleQuery query, CancellationToken cancellationToken)
    {
        var people = await knownPeople.ListAsync(cancellationToken);

        return
        [
            .. people
                .Where(user => user.DisplayName is not null)
                .OrderBy(user => user.DisplayName, StringComparer.CurrentCultureIgnoreCase)
                .Select(user => new KnownPersonResponse(user.Id.Value, user.DisplayName!)),
        ];
    }
}
