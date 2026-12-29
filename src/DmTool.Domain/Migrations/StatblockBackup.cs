using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Migrations;

public sealed record StatblockBackup(string Data, PluginVersion StateVersion)
{
    public string Fingerprint => MigrationFingerprint.Of(Data, draft: null, play: null, StateVersion);

    public static StatblockBackup Of(Statblock statblock) => new(statblock.Data, statblock.StateVersion);

    public StatblockBackup WithEntryReferences(EntryReferenceMap map) =>
        this with { Data = map("data", EntryReferenceForm.Json, Data, Statblock.DataMaxLength) };
}
