using Mediator;

namespace DmTool.Application.Compendium.Queries.ListContentPacks;

public sealed record ListContentPacksQuery(string Locale) : IQuery<IReadOnlyList<ContentPackResponse>>;
