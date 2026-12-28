using Mediator;

namespace DmTool.Application.Compendium.Queries.ListRemovedCompendium;

public sealed record ListRemovedCompendiumQuery(string Locale) : IQuery<RemovedCompendiumResponse>;
