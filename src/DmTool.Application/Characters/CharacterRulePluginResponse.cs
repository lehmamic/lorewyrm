using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters;

public sealed record CharacterRulePluginResponse(
    RulePluginResponse? Plugin, bool NeedsClientUpdate, bool IsCalculationOutdated, RuleSystemUpgradeResponse? PendingUpgrade);
