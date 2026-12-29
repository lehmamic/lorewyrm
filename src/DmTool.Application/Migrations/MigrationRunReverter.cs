using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.Statblocks;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed class MigrationRunReverter(
    ICharacterRepository characters,
    IStatblockRepository statblocks,
    IMigrationRunRepository repository,
    MigrationRuns runs,
    IEnumerable<IReferencingDocuments> collections,
    ICompendiumEntryStore compendium,
    IEntryReplacementRepository choices,
    EntryReplacementCatalog replacements,
    ContentPackWriteLock writeLock,
    IClock clock)
{
    private const int MaxAttempts = 3;

    public async Task RevertAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        // Again, in case the process died before the command did it
        await repository.SetExpiryAsync(run.Id, null, cancellationToken);

        var migrated = (await repository.ListItemsAsync(run.Id, cancellationToken))
            .Where(item => item.Outcome == MigrationOutcome.Migrated);
        foreach (var summary in migrated)
        {
            await runs.KeepLeaseAsync(run, cancellationToken);
            if (await repository.FindItemAsync(run.Id, summary.Subject, cancellationToken) is { } item)
            {
                await runs.RecordAsync(
                    item with { Outcome = await RevertAsync(run, item, cancellationToken) }, cancellationToken);
            }
        }

        // Last, so that the entry is either in use again or still has its replacement when a cleanup looks at it
        if (run.IsChosenReplacement)
        {
            await ForgetChoiceAsync(run, cancellationToken);
        }

        await runs.FinishTakingBackAsync(run, cancellationToken);
    }

    // A deleted entry keeps its replacement, nothing else would lead from its id to an entry.
    private async Task ForgetChoiceAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var forgotten = new List<EntryReplacement>();
        foreach (var choice in run.Replacements)
        {
            if (await compendium.ExistsAsync(choice.From, cancellationToken))
            {
                forgotten.Add(choice);
            }
        }

        await choices.ForgetChoicesAsync(forgotten, cancellationToken);
        replacements.Invalidate();
    }

    private async Task<MigrationOutcome> RevertAsync(
        MigrationRun run, MigrationItem item, CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < MaxAttempts; attempt++)
        {
            try
            {
                var isReverted = item switch
                {
                    { Character: { } backup } => await RevertCharacterAsync(run, item, backup, cancellationToken),
                    { Statblock: { } backup } => await RevertStatblockAsync(run, item, backup, cancellationToken),
                    { References: { } backup } => await RevertReferencesAsync(item, backup, cancellationToken),
                    _ => false,
                };
                return isReverted ? MigrationOutcome.Reverted : MigrationOutcome.ChangedSince;
            }
            catch (ConcurrentChangeException)
            {
            }
        }

        return MigrationOutcome.ChangedSince;
    }

    private async Task<bool> RevertReferencesAsync(
        MigrationItem item, ReferenceBackup backup, CancellationToken cancellationToken)
    {
        var documents = collections.Single(documents => documents.Kind == item.Subject.Kind);
        if (await documents.FindAsync(item.Subject.Id, cancellationToken) is not { } document)
        {
            return false;
        }

        try
        {
            var isComplete = backup.Restore(document);
            await documents.UpdateAsync(document, cancellationToken);
            return isComplete;
        }
        catch (DomainException)
        {
            return false;
        }
    }

    private async Task<bool> RevertCharacterAsync(
        MigrationRun run, MigrationItem item, CharacterBackup backup, CancellationToken cancellationToken)
    {
        if (await characters.FindByIdAsync(CharacterId.From(item.Subject.Id), cancellationToken)
            is not { IsDeleted: false } character)
        {
            return false;
        }

        var current = CharacterBackup.Of(character).Fingerprint;
        if (current != item.Fingerprint)
        {
            return IsAlreadyReverted(run, current, backup.Fingerprint, character.RefusedMigrations.Find(run.RequireTarget().MajorLine));
        }

        character.TakeMigrationBack(backup, TakenBack(run));
        await characters.UpdateAsync(character, cancellationToken);
        return true;
    }

    private async Task<bool> RevertStatblockAsync(
        MigrationRun run, MigrationItem item, StatblockBackup backup, CancellationToken cancellationToken)
    {
        if (await statblocks.FindByIdAsync(StatblockId.From(item.Subject.Id), cancellationToken)
            is not { IsDeleted: false } statblock)
        {
            return false;
        }

        var current = StatblockBackup.Of(statblock).Fingerprint;
        if (current != item.Fingerprint)
        {
            return IsAlreadyReverted(run, current, backup.Fingerprint, statblock.MigrationHold);
        }

        statblock.TakeMigrationBack(backup, TakenBack(run));
        await statblocks.UpdateAsync(statblock, cancellationToken);
        return true;
    }

    private static bool IsAlreadyReverted(MigrationRun run, string current, string backup, MigrationHold? hold) =>
        current == backup && (hold?.HasTakenBack(run.RequireTarget()) ?? false);

    private MigrationHold TakenBack(MigrationRun run) =>
        new(run.RequireTarget(), MigrationHoldReason.TakenBack, clock.GetCurrentInstant(), run.Id);
}
