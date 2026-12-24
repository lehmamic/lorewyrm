using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Domain.Statblocks;

public sealed class Statblock : Entity<StatblockId>, IReferencesEntries
{
    public const int NameMaxLength = 120;
    public const int NotesMaxLength = 20_000;
    public const int DataMaxLength = 200_000;
    public const int SourceKeyMaxLength = 300;

    public Statblock(
        StatblockId id,
        CampaignId campaignId,
        string name,
        string data,
        PluginVersion stateVersion,
        string? notes,
        StatblockBase? @base,
        CompendiumEntryId? copiedFromEntryId,
        string? sourceKey,
        Instant createdAt,
        Instant? updatedAt,
        Instant? deletedAt,
        long? version = null,
        MigrationHold? migrationHold = null)
    {
        Id = id;
        CampaignId = campaignId;
        Name = name;
        Data = data;
        StateVersion = stateVersion;
        Notes = notes;
        Base = @base;
        CopiedFromEntryId = copiedFromEntryId;
        SourceKey = sourceKey;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        DeletedAt = deletedAt;
        Version = version;
        MigrationHold = migrationHold;
    }

    public CampaignId CampaignId { get; }

    public string Name { get; private set; }

    public string Data { get; private set; }

    public PluginVersion StateVersion { get; private set; }

    public MigrationHold? MigrationHold { get; private set; }

    public string? Notes { get; private set; }

    public StatblockBase? Base { get; private set; }

    public CompendiumEntryId? CopiedFromEntryId { get; private set; }

    public string? SourceKey { get; }

    public Instant CreatedAt { get; }

    public Instant? UpdatedAt { get; private set; }

    public Instant? DeletedAt { get; private set; }

    public long? Version { get; private set; }

    public bool IsDeleted => DeletedAt is not null;

    public static Statblock Create(
        CampaignId campaignId,
        string name,
        string data,
        string? notes,
        PluginVersion stateVersion,
        Instant now,
        CompendiumEntryId? copiedFromEntryId = null,
        string? sourceKey = null) =>
        new(
            StatblockId.New(),
            campaignId,
            RequireName(name),
            RequireData(data),
            stateVersion,
            OptionalNotes(notes),
            @base: null,
            copiedFromEntryId,
            Text.Optional(sourceKey, SourceKeyMaxLength, "source key of a stat block"),
            now,
            updatedAt: null,
            deletedAt: null);

    public void Update(string name, string data, string? notes, PluginVersion validatedWith, Instant now)
    {
        EnsureNotDeleted();

        Name = RequireName(name);
        Data = RequireData(data);
        Notes = OptionalNotes(notes);
        UpdatedAt = now;

        if (StateVersion < validatedWith)
        {
            KeepDataFor(validatedWith);
        }
    }

    public bool NeedsMigrationTo(PluginVersion target) =>
        !IsDeleted && StateVersion < target && !(MigrationHold?.Refuses(target) ?? false);

    public void KeepDataFor(PluginVersion version)
    {
        StateVersion = version;
        MigrationHold = null;
    }

    public void Migrate(StatblockBackup migrated)
    {
        EnsureNotDeleted();

        Data = RequireData(migrated.Data);
        KeepDataFor(migrated.StateVersion);
    }

    public void TakeMigrationBack(StatblockBackup backup, MigrationHold hold)
    {
        EnsureNotDeleted();

        Data = backup.Data;
        StateVersion = backup.StateVersion;
        HoldMigration(hold);
    }

    public void HoldMigration(MigrationHold hold) =>
        MigrationHold = hold.KeepHigherTargetOf(MigrationHold);

    public void BaseOn(CompendiumEntryId entryId, bool isUsedAsBase)
    {
        EnsureCanHaveABase(isUsedAsBase);

        Base = StatblockBase.OfEntry(entryId);
    }

    public void BaseOn(Statblock other, bool isUsedAsBase)
    {
        EnsureCanHaveABase(isUsedAsBase);

        if (other.Id == Id)
        {
            throw new DomainException("A stat block cannot be based on itself.");
        }

        if (other.CampaignId != CampaignId)
        {
            throw new DomainException("A stat block can only be based on a stat block of the same campaign.");
        }

        if (other.IsDeleted)
        {
            throw new DomainException("A stat block cannot be based on a deleted stat block.");
        }

        if (other.Base is not null)
        {
            throw new DomainException($"'{other.Name}' is based on another stat block and cannot be a base itself.");
        }

        Base = StatblockBase.OfStatblock(other.Id);
    }

    public void RemoveBase()
    {
        EnsureNotDeleted();

        Base = null;
    }

    public void Delete(Instant now)
    {
        EnsureNotDeleted();

        DeletedAt = now;
        UpdatedAt = now;
    }

    public void Restore(Instant now)
    {
        if (!IsDeleted)
        {
            return;
        }

        DeletedAt = null;
        UpdatedAt = now;
    }

    public void MapEntryReferences(EntryReferenceMap map)
    {
        Data = map("data", EntryReferenceForm.Json, Data, DataMaxLength);
        Notes = map.Markdown("notes", Notes, NotesMaxLength);
        Base = Base is { EntryId: { } based } ? StatblockBase.OfEntry(map.Entry("base", based)) : Base;
        CopiedFromEntryId = CopiedFromEntryId is { } copied ? map.Entry("copiedFrom", copied) : null;
    }

    public void MarkSaved(long version) => Version = version;

    private static string RequireName(string name) => Text.Required(name, NameMaxLength, "name of a stat block");

    private static string RequireData(string data) => Text.Required(data, DataMaxLength, "data of a stat block");

    private static string? OptionalNotes(string? notes) => Text.Optional(notes, NotesMaxLength, "notes of a stat block");

    private void EnsureCanHaveABase(bool isUsedAsBase)
    {
        EnsureNotDeleted();

        if (isUsedAsBase)
        {
            throw new DomainException("Other stat blocks are based on this one, so it cannot have a base itself.");
        }
    }

    private void EnsureNotDeleted()
    {
        if (IsDeleted)
        {
            throw new DomainException("The stat block has been deleted.");
        }
    }
}
