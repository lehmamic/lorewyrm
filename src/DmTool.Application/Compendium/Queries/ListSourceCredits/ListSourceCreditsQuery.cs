using Mediator;

namespace DmTool.Application.Compendium.Queries.ListSourceCredits;

public sealed record ListSourceCreditsQuery(IReadOnlyCollection<SourceCreditKey> Keys, string Locale)
    : IQuery<IReadOnlyList<SourceCreditResponse>>;
