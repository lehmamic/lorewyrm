using DmTool.Application.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters.Play;

internal sealed record PlayContext(
    Character Character,
    Campaign? Campaign,
    CharacterRuleSet RuleSet,
    EntryReplacements Replacements,
    SourceAccess Access);
