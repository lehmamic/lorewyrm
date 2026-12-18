using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListLockedOptions;

public sealed record ListLockedOptionsQuery(CharacterId CharacterId, string Locale)
    : IQuery<IReadOnlyList<LockedOptionResponse>>;
