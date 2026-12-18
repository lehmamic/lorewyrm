using Mediator;

namespace DmTool.Application.Invitations.Queries.ListKnownPeople;

public sealed record ListKnownPeopleQuery : IQuery<IReadOnlyList<KnownPersonResponse>>;
