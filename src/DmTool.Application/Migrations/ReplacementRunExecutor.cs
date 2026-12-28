using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Characters;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Migrations;

public sealed partial class ReplacementRunExecutor(
    IEnumerable<IReferencingDocuments> collections,
    ICampaignRepository campaigns,
    CharacterRules rules,
    RulePluginSelection plugins,
    EntryReplacementCatalog replacements,
    MigrationRuns runs,
    ILogger<ReplacementRunExecutor> logger)
{
    private const int MaxAttempts = 3;
    private const string NotRewritten = "The document could not be read or rewritten.";
    private const string KeptChanging = "The document was changed again and again while it was rewritten.";

    public async Task ExecuteAsync(MigrationRun run, CancellationToken cancellationToken)
    {
        await runs.BeginAsync(run, cancellationToken);

        foreach (var documents in collections.OrderBy(documents => documents.Kind))
        {
            foreach (var id in await documents.ListIdsAsync(cancellationToken))
            {
                await runs.KeepLeaseAsync(run, cancellationToken);
                await RewriteAsync(run, documents, new MigrationSubject(documents.Kind, id), cancellationToken);
            }
        }

        await runs.FinishAsync(run, cancellationToken);
    }

    private async Task RewriteAsync(
        MigrationRun run, IReferencingDocuments documents, MigrationSubject subject, CancellationToken cancellationToken)
    {
        string? name = null;
        try
        {
            for (var attempt = 0; attempt < MaxAttempts; attempt++)
            {
                if (await documents.FindAsync(subject.Id, cancellationToken) is not { } document)
                {
                    return;
                }

                name = NameOf(document);
                if (await TryRewriteAsync(run, documents, subject, document, name, cancellationToken))
                {
                    return;
                }
            }

            await FailAsync(run, documents, subject, name, KeptChanging, cancellationToken);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogFailed(exception, subject.Kind, subject.Id, run.Key);
            await FailAsync(
                run,
                documents,
                subject,
                name,
                exception is DomainException ? exception.Message : NotRewritten,
                cancellationToken);
        }
    }

    private async Task<bool> TryRewriteAsync(
        MigrationRun run,
        IReferencingDocuments documents,
        MigrationSubject subject,
        IReferencesEntries document,
        string? name,
        CancellationToken cancellationToken)
    {
        var effective = run.IsChosenReplacement
            ? EntryReplacements.OfPairs(run.Replacements)
            : (await ContextOfAsync(run, document, cancellationToken)).Only(run.Replacements);
        if (effective.IsEmpty)
        {
            return true;
        }

        var backup = ReferenceBackup.Rewrite(document, effective.AsMap());
        if (backup.Values.Count == 0)
        {
            return true;
        }

        var former = await runs.FindItemAsync(run.Id, subject, cancellationToken);
        if (former?.References is { } earlier)
        {
            backup = backup.MergedOver(earlier);
        }

        // Before the document, so that no change is ever stored without its backup
        await runs.RecordAsync(
            new MigrationItem(run.Id, subject, MigrationOutcome.Migrated, name, References: backup), cancellationToken);

        try
        {
            await documents.UpdateAsync(document, cancellationToken);
            return true;
        }
        catch (ConcurrentChangeException)
        {
            await runs.ResetItemAsync(run.Id, subject, former, cancellationToken);
            return false;
        }
    }

    private async Task<EntryReplacements> ContextOfAsync(
        MigrationRun run, IReferencesEntries document, CancellationToken cancellationToken)
    {
        var plugin = document switch
        {
            Character character when character.RuleSystemId == run.SystemId =>
                await PluginOfAsync(character, cancellationToken),
            Statblock statblock => await PluginOfAsync(run, statblock.CampaignId, cancellationToken),
            Session session => await PluginOfAsync(run, session.CampaignId, cancellationToken),
            _ => null,
        };

        return await replacements.LoadAsync(run.SystemId, plugin, cancellationToken);
    }

    private async Task<RulePlugin?> PluginOfAsync(Character character, CancellationToken cancellationToken)
    {
        var campaign = character.CampaignId is { } id
            ? await campaigns.FindByIdAsync(id, cancellationToken) is { IsDeleted: false } live ? live : null
            : null;

        return (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin;
    }

    private async Task<RulePlugin?> PluginOfAsync(
        MigrationRun run, CampaignId campaignId, CancellationToken cancellationToken) =>
        await campaigns.FindByIdAsync(campaignId, cancellationToken) is { } campaign
        && campaign.RuleSystemId == run.SystemId
            ? await plugins.ResolveMajorAsync(campaign.RuleSystemId, campaign.RuleSystemMajor, cancellationToken)
            : null;

    private async Task FailAsync(
        MigrationRun run,
        IReferencingDocuments documents,
        MigrationSubject subject,
        string? name,
        string message,
        CancellationToken cancellationToken)
    {
        if ((await runs.FindItemAsync(run.Id, subject, cancellationToken))?.References is { } backup
            && await MayBeWrittenAsync(run, documents, subject, backup, cancellationToken))
        {
            return;
        }

        await runs.RecordAsync(
            new MigrationItem(run.Id, subject, MigrationOutcome.Failed, name, message), cancellationToken);
    }

    private async Task<bool> MayBeWrittenAsync(
        MigrationRun run,
        IReferencingDocuments documents,
        MigrationSubject subject,
        ReferenceBackup backup,
        CancellationToken cancellationToken)
    {
        try
        {
            return await documents.FindAsync(subject.Id, cancellationToken) is not { } stored || backup.IsWrittenTo(stored);
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogNotReadAgain(exception, subject.Kind, subject.Id, run.Key);
            return true;
        }
    }

    private static string? NameOf(IReferencesEntries document) =>
        document switch
        {
            Character character => character.Name,
            Statblock statblock => statblock.Name,
            _ => null,
        };

    [LoggerMessage(Level = LogLevel.Error, Message = "{Kind} {SubjectId} was not rewritten by the migration run {Run}.")]
    private partial void LogFailed(Exception exception, MigrationSubjectKind kind, Guid subjectId, string run);

    [LoggerMessage(
        Level = LogLevel.Error,
        Message = "{Kind} {SubjectId} could not be read again after the migration run {Run} failed to write it. Its backup stays.")]
    private partial void LogNotReadAgain(Exception exception, MigrationSubjectKind kind, Guid subjectId, string run);
}
