using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Migrations;

public sealed partial class MigrationTrial(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    IStatblockRepository statblocks,
    IRulePluginRepository plugins,
    CharacterRuleEngine ruleEngine,
    CharacterMigrator characterMigrator,
    StatblockMigrator statblockMigrator,
    ILogger<MigrationTrial> logger)
{
    internal async Task<MigrationTrialResponse> RunAsync(
        RulePlugin plugin, IReadOnlyList<ContentPackImport> imports, CancellationToken cancellationToken)
    {
        var catalog = new EntryReplacementCatalog(new UploadedCompendium(ruleEngine.StoredEntries.Stored, imports), plugins);
        var failures = new List<MigrationTrialFailure>();
        var triedCharacters = await TryCharactersAsync(plugin, imports, catalog, failures, cancellationToken);
        var triedStatblocks = await TryStatblocksAsync(plugin, imports, catalog, failures, cancellationToken);

        return new MigrationTrialResponse(
            new CharacterTrialCounts(
                triedCharacters.Count(IsOk),
                triedCharacters.Count(kind => kind == MigrationResultKind.Failed),
                triedCharacters.Count(kind => kind == MigrationResultKind.WaitingForBook)),
            new StatblockTrialCounts(
                triedStatblocks.Count(IsOk), triedStatblocks.Count(kind => kind == MigrationResultKind.Failed)),
            failures);
    }

    private static bool IsOk(MigrationResultKind kind) =>
        kind is MigrationResultKind.Migrated or MigrationResultKind.StateKept;

    private async Task<List<MigrationResultKind>> TryCharactersAsync(
        RulePlugin plugin,
        IReadOnlyList<ContentPackImport> imports,
        EntryReplacementCatalog catalog,
        List<MigrationTrialFailure> failures,
        CancellationToken cancellationToken)
    {
        var target = plugin.Manifest.Version;
        var candidates = await characters.ListMigrationCandidatesAsync(
            plugin.Manifest.SystemId, campaignId: null, target, cancellationToken);
        var tried = new List<MigrationResultKind>();
        foreach (var candidate in candidates.Where(candidate => candidate.StateVersion < target))
        {
            await TryAsync(
                MigrationSubject.Of(candidate.Id),
                candidate.StateVersion,
                () => TryCharacterAsync(candidate.Id, plugin, imports, catalog, cancellationToken),
                tried,
                failures,
                cancellationToken);
        }

        return tried;
    }

    private async Task<List<MigrationResultKind>> TryStatblocksAsync(
        RulePlugin plugin,
        IReadOnlyList<ContentPackImport> imports,
        EntryReplacementCatalog catalog,
        List<MigrationTrialFailure> failures,
        CancellationToken cancellationToken)
    {
        var target = plugin.Manifest.Version;
        var campaignIds = await campaigns.ListIdsByRuleSystemAsync(
            plugin.Manifest.SystemId, major: null, cancellationToken);
        var candidates = await statblocks.ListMigrationCandidatesAsync(campaignIds, target, cancellationToken);
        var tried = new List<MigrationResultKind>();
        foreach (var candidate in candidates.Where(candidate => candidate.StateVersion < target))
        {
            await TryAsync(
                MigrationSubject.Of(candidate.Id),
                candidate.StateVersion,
                () => TryStatblockAsync(candidate.Id, plugin, imports, catalog, cancellationToken),
                tried,
                failures,
                cancellationToken);
        }

        return tried;
    }

    private async Task TryAsync(
        MigrationSubject subject,
        PluginVersion stateVersion,
        Func<Task<(MigrationResultKind Kind, string? Message)?>> migrate,
        List<MigrationResultKind> tried,
        List<MigrationTrialFailure> failures,
        CancellationToken cancellationToken)
    {
        (MigrationResultKind Kind, string? Message)? result;
        try
        {
            result = await migrate();
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogStopped(exception, subject.Kind, subject.Id);
            result = (MigrationResultKind.Failed, MigrationTrialMessage.Unexpected);
        }

        if (result is not var (kind, message))
        {
            return;
        }

        tried.Add(kind);
        if (kind == MigrationResultKind.Failed)
        {
            failures.Add(new MigrationTrialFailure(subject.Kind, subject.Id, stateVersion.Value, message!));
        }
    }

    private async Task<(MigrationResultKind, string?)?> TryCharacterAsync(
        CharacterId id,
        RulePlugin plugin,
        IReadOnlyList<ContentPackImport> imports,
        EntryReplacementCatalog catalog,
        CancellationToken cancellationToken)
    {
        if (await characters.FindByIdAsync(id, cancellationToken) is not { IsDeleted: false } character
            || character.StateVersion >= plugin.Manifest.Version)
        {
            return null;
        }

        var campaign = character.CampaignId is { } campaignId
            && await campaigns.FindByIdAsync(campaignId, cancellationToken) is { IsDeleted: false } live
                ? live
                : null;
        var entries = new UploadedCompendium(ruleEngine.StoredEntries.Stored, imports);
        var lookup = new CompendiumEntryLookup(entries, catalog);
        var replacements = await catalog.LoadAsync(plugin.Manifest.SystemId, plugin, cancellationToken);
        replacements.ApplyTo(character);
        var migration = await characterMigrator.PrepareAsync(
            character, campaign, plugin, new MigrationReading(lookup, WithBooksOfCaller: false), cancellationToken);

        return (
            migration.Kind,
            migration.Message is { } message
                ? MigrationTrialMessage.Clean(
                    message,
                    character.Name,
                    [
                        (RulePluginSchemas.CharacterDraft, character.State),
                        .. (character.Draft?.States ?? []).Select(state => (RulePluginSchemas.CharacterDraft, (string?)state)),
                        (RulePluginSchemas.CharacterPlay, character.Play),
                    ],
                    entries.Returned.Select(replacements.InEntry).SelectMany(EntryTexts.FromContentPacks),
                    character.RuleSystemId)
                : null);
    }

    private async Task<(MigrationResultKind, string?)?> TryStatblockAsync(
        StatblockId id,
        RulePlugin plugin,
        IReadOnlyList<ContentPackImport> imports,
        EntryReplacementCatalog catalog,
        CancellationToken cancellationToken)
    {
        if (await statblocks.FindByIdAsync(id, cancellationToken) is not { IsDeleted: false } statblock
            || statblock.StateVersion >= plugin.Manifest.Version
            || await campaigns.FindByIdAsync(statblock.CampaignId, cancellationToken) is not { IsDeleted: false } campaign)
        {
            return null;
        }

        var entries = new UploadedCompendium(ruleEngine.StoredEntries.Stored, imports);
        var lookup = new CompendiumEntryLookup(entries, catalog);
        var replacements = await catalog.LoadAsync(plugin.Manifest.SystemId, plugin, cancellationToken);
        replacements.ApplyTo(statblock);
        var migration = await statblockMigrator.PrepareAsync(
            statblock, campaign, plugin, new MigrationReading(lookup, WithBooksOfCaller: false), cancellationToken);

        return (
            migration.Kind,
            migration.Message is { } message
                ? MigrationTrialMessage.Clean(
                    message,
                    statblock.Name,
                    [(RulePluginSchemas.StatblockData, statblock.Data)],
                    entries.Returned.Select(replacements.InEntry).SelectMany(EntryTexts.FromContentPacks),
                    plugin.Manifest.SystemId)
                : null);
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The trial migration of {Kind} {SubjectId} stopped.")]
    private partial void LogStopped(Exception exception, MigrationSubjectKind kind, Guid subjectId);
}
