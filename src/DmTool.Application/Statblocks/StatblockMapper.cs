using DmTool.Application.Migrations;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Statblocks;

[Mapper]
internal static partial class StatblockMapper
{
    [MapperIgnoreSource(nameof(Statblock.Version))]
    [MapperIgnoreSource(nameof(Statblock.DeletedAt))]
    [MapperIgnoreSource(nameof(Statblock.IsDeleted))]
    public static partial StatblockResponse ToResponse(this Statblock statblock);

    private static string MapVersion(PluginVersion version) => version.Value;

    private static MigrationHoldResponse? MapHold(MigrationHold? hold) => MigrationHoldResponse.From(hold);

    private static Guid MapStatblockId(StatblockId id) => id.Value;

    private static Guid MapCampaignId(CampaignId id) => id.Value;

    private static string MapEntryId(CompendiumEntryId id) => id.Value;
}
