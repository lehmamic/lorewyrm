using System.Security.Cryptography;
using System.Text;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Migrations;

public sealed class MigrationRun : Entity<MigrationRunId>
{
    public static readonly Duration BackupRetention = Duration.FromDays(30);

    private const string ChosenKeyPrefix = "choose:";

    public MigrationRun(
        MigrationRunId id,
        string key,
        RuleSystemId systemId,
        PluginVersion? target,
        MigrationTrigger trigger,
        CampaignId? campaignId,
        MigrationSubject? subject,
        MigrationRunStatus status,
        Instant createdAt,
        Instant? finishedAt = null,
        Instant? backupsUntil = null,
        MigrationCounts? counts = null,
        Instant? revertedAt = null,
        UserId? revertedBy = null,
        Instant? leasedUntil = null,
        long? version = null,
        IReadOnlyList<EntryReplacement>? replacements = null,
        ReplacementCause? cause = null)
    {
        Replacements = replacements ?? [];
        if (target is null == (Replacements.Count == 0) || (Replacements.Count > 0) != (cause is not null))
        {
            throw new DomainException("A migration run has either a target version or replaced entries with their cause.");
        }

        Cause = cause;
        Id = id;
        Key = key;
        SystemId = systemId;
        Target = target;
        Trigger = trigger;
        CampaignId = campaignId;
        Subject = subject;
        Status = status;
        CreatedAt = createdAt;
        FinishedAt = finishedAt;
        BackupsUntil = backupsUntil;
        Counts = counts;
        RevertedAt = revertedAt;
        RevertedBy = revertedBy;
        LeasedUntil = leasedUntil;
        Version = version;
    }

    public string Key { get; }

    public RuleSystemId SystemId { get; }

    public PluginVersion? Target { get; }

    public PluginVersion RequireTarget() =>
        Target ?? throw new DomainException("This migration run replaces entries and has no target version.");

    public IReadOnlyList<EntryReplacement> Replacements { get; }

    public ReplacementCause? Cause { get; }

    public bool ReplacesEntries => Replacements.Count > 0;

    public bool IsChosenReplacement => Trigger == MigrationTrigger.ChosenReplacement;

    public MigrationTrigger Trigger { get; }

    public CampaignId? CampaignId { get; }

    public MigrationSubject? Subject { get; }

    public MigrationRunStatus Status { get; private set; }

    public Instant CreatedAt { get; }

    public Instant? FinishedAt { get; private set; }

    public Instant? BackupsUntil { get; private set; }

    public MigrationCounts? Counts { get; private set; }

    public Instant? RevertedAt { get; private set; }

    public UserId? RevertedBy { get; private set; }

    public Instant? LeasedUntil { get; private set; }

    public long? Version { get; private set; }

    public bool IsMigrating => Status is MigrationRunStatus.Pending or MigrationRunStatus.Running;

    public static string InstallKey(RuleSystemId systemId, PluginVersion target) => $"install:{systemId}@{target}";

    public static string CampaignKey(CampaignId campaignId, PluginVersion target) =>
        $"campaign:{campaignId.Value:N}@{target}";

    public static string ReplacementKey(RuleSystemId systemId, IEnumerable<EntryReplacement> replacements)
    {
        var pairs = string.Join('\n', replacements.Select(pair => $"{pair.From}>{pair.To}").Order(StringComparer.Ordinal));
        return $"replace:{systemId}:{Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(pairs)))}";
    }

    public static MigrationTrigger TriggerOfReplacement(string key) =>
        key.StartsWith(ChosenKeyPrefix, StringComparison.Ordinal)
            ? MigrationTrigger.ChosenReplacement
            : MigrationTrigger.ReplacedEntries;

    public static MigrationRun ForReplacements(
        RuleSystemId systemId, IReadOnlyList<EntryReplacement> replacements, ReplacementCause cause, Instant now) =>
        ForReplacements(ReplacementKey(systemId, replacements), systemId, replacements, cause, now);

    public static MigrationRun ForChosenReplacement(
        RuleSystemId systemId, IReadOnlyList<EntryReplacement> replacements, ReplacementCause cause, Instant now) =>
        ForReplacements($"{ChosenKeyPrefix}{systemId}:{Guid.CreateVersion7():N}", systemId, replacements, cause, now);

    private static MigrationRun ForReplacements(
        string key, RuleSystemId systemId, IReadOnlyList<EntryReplacement> replacements, ReplacementCause cause, Instant now) =>
        new(
            MigrationRunId.New(),
            key,
            systemId,
            target: null,
            TriggerOfReplacement(key),
            campaignId: null,
            subject: null,
            MigrationRunStatus.Pending,
            now,
            replacements:
            [
                .. replacements.OrderBy(pair => pair.From.Value, StringComparer.Ordinal),
            ],
            cause: cause);

    public static MigrationRun ForInstall(RuleSystemId systemId, PluginVersion target, Instant now) =>
        new(
            MigrationRunId.New(),
            InstallKey(systemId, target),
            systemId,
            target,
            MigrationTrigger.Install,
            campaignId: null,
            subject: null,
            MigrationRunStatus.Pending,
            now);

    public static MigrationRun ForCampaign(
        CampaignId campaignId, RuleSystemId systemId, PluginVersion target, Instant now) =>
        new(
            MigrationRunId.New(),
            CampaignKey(campaignId, target),
            systemId,
            target,
            MigrationTrigger.CampaignUpgrade,
            campaignId,
            subject: null,
            MigrationRunStatus.Pending,
            now);

    public static MigrationRun ForSubject(
        MigrationTrigger trigger,
        MigrationSubject subject,
        CampaignId? campaignId,
        RuleSystemId systemId,
        PluginVersion target,
        Duration lease,
        Instant now) =>
        new(
            MigrationRunId.New(),
            $"{trigger}:{subject.Kind}:{subject.Id:N}@{target}".ToLowerInvariant(),
            systemId,
            target,
            trigger,
            campaignId,
            subject,
            MigrationRunStatus.Running,
            now,
            leasedUntil: now + lease);

    public bool CanBeTakenBack(Instant now) =>
        Status == MigrationRunStatus.Completed && Counts is { Migrated: > 0 } && now < BackupsUntil;

    public void ExtendLease(Instant until) => LeasedUntil = until;

    public void Begin()
    {
        if (Status == MigrationRunStatus.Pending)
        {
            Status = MigrationRunStatus.Running;
        }
    }

    public void Finish(MigrationCounts counts, Instant now)
    {
        if (!IsMigrating)
        {
            throw new DomainException("This migration run has already finished.");
        }

        Status = MigrationRunStatus.Completed;
        FinishedAt = now;
        BackupsUntil = now + BackupRetention;
        Counts = counts;
        LeasedUntil = null;
    }

    public void Recount(MigrationCounts counts) => Counts = counts;

    public void TakeBack(UserId by, Instant now)
    {
        if (Status is MigrationRunStatus.Reverting or MigrationRunStatus.Reverted)
        {
            throw new DomainException("This migration run has already been taken back.");
        }

        if (Status != MigrationRunStatus.Completed)
        {
            throw new DomainException("Wait until this migration run has finished.");
        }

        if (now >= BackupsUntil)
        {
            throw new DomainException("The backups of this migration run have been deleted, it can no longer be taken back.");
        }

        if (!CanBeTakenBack(now))
        {
            throw new DomainException("This migration run changed nothing.");
        }

        Status = MigrationRunStatus.Reverting;
        RevertedBy = by;
        LeasedUntil = null;
    }

    public void FinishTakingBack(MigrationCounts counts, Instant now)
    {
        if (Status != MigrationRunStatus.Reverting)
        {
            throw new DomainException("This migration run is not being taken back.");
        }

        Status = MigrationRunStatus.Reverted;
        RevertedAt = now;
        Counts = counts;
        LeasedUntil = null;
    }

    public void MarkSaved(long version) => Version = version;
}
