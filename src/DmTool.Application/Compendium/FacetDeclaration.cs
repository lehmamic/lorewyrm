using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed record FacetDeclaration(RuleSystemId SystemId, FacetDefinition Definition, string OriginalLanguage);
