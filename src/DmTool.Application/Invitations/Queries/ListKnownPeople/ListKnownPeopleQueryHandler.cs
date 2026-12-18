using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Invitations.Queries.ListKnownPeople;

[AllowWithoutResourceAuthorization("Returns only people who share a campaign or world with the caller.")]
public sealed class ListKnownPeopleQueryHandler(KnownPeople knownPeople, IUserRepository users)
    : IQueryHandler<ListKnownPeopleQuery, IReadOnlyList<KnownPersonResponse>>
{
    public async ValueTask<IReadOnlyList<KnownPersonResponse>> Handle(ListKnownPeopleQuery query, CancellationToken cancellationToken)
    {
        var people = await users.FindByIdsAsync([.. await knownPeople.ListAsync(cancellationToken)], cancellationToken);

        return
        [
            .. people
                .Where(user => user.DisplayName is not null)
                .OrderBy(user => user.DisplayName, StringComparer.CurrentCultureIgnoreCase)
                .Select(user => new KnownPersonResponse(user.Id.Value, user.DisplayName!)),
        ];
    }
}
