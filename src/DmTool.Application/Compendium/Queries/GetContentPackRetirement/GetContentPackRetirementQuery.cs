using Mediator;

namespace DmTool.Application.Compendium.Queries.GetContentPackRetirement;

public sealed record GetContentPackRetirementQuery(string PackId) : IQuery<ContentPackRetirementResponse?>;
