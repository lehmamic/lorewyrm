using DmTool.Application.Compendium.Queries.ListSourceCredits;

namespace DmTool.Server.GraphQL.Compendium;

public sealed record SourceCreditsKey(SourceCreditKey Source, string Locale);
