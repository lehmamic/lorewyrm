namespace DmTool.Domain.RulePlugins;

public enum SupersededPluginState
{
    StudioUnknown,
    KeptForStudio,
    WaitsForMigration,
    Removable,
}
