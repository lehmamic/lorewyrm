using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters;

internal sealed record CompletedWorkflow(
    Character Character, Campaign? Campaign, CharacterRuleSet RuleSet, SourceAccess Access);
