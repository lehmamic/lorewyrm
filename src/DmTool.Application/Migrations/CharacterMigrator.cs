using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed partial class CharacterMigrator(
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterOptions options,
    CharacterRuleEngine ruleEngine,
    CharacterCalculator calculator,
    IRuleEngine engine,
    MigrationRuns runs,
    IClock clock,
    ILogger<CharacterMigrator> logger)
{
    private const string Character = "character";
    private const string FromVersion = "fromVersion";

    public async Task MigrateOpenedAsync(Character character, Campaign? campaign, CancellationToken cancellationToken)
    {
        var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin;
        if (plugin is null)
        {
            return;
        }

        if (!character.NeedsMigrationTo(plugin.Manifest.Version))
        {
            if (character.ReviseHold(plugin.Manifest.Version))
            {
                await characters.UpdateAsync(character, cancellationToken);
            }

            return;
        }

        var migration = await PrepareAsync(character, campaign, plugin, StoredReading, cancellationToken);
        await ApplyAsync(character, migration, MigrationTrigger.Opened, run: null, cancellationToken);
    }

    internal MigrationReading StoredReading => new(ruleEngine.StoredEntries, WithBooksOfCaller: true);

    internal async Task<CharacterMigration> PrepareAsync(
        Character character,
        Campaign? campaign,
        RulePlugin plugin,
        MigrationReading reading,
        CancellationToken cancellationToken)
    {
        var target = plugin.Manifest.Version;
        CharacterRuleSession? session = null;
        SourceAccess? access = null;

        try
        {
            if (!await engine.HasHookAsync(plugin.ToScript(), PluginOperation.Migrate, cancellationToken))
            {
                return new CharacterMigration(target, MigrationResultKind.StateKept);
            }

            access = await options.AccessOfOwnerAsync(
                character, campaign, reading.WithBooksOfCaller, cancellationToken);
            var locked = await CharacterOptions.FindInLockedBooksAsync(
                ReferencesOf(character), character.RuleSystemId, plugin, access, reading.Entries, cancellationToken);
            if (locked.Count > 0)
            {
                return Waiting(target, locked);
            }

            session = ruleEngine.Open((character.RuleSystemId, target.MajorLine), plugin, access, reading.Entries);
            var before = CharacterBackup.Of(character);
            var migrated = await MigrateStatesAsync(character, before, session, target, cancellationToken);
            if (session.LockedEntries.Count > 0)
            {
                return Waiting(target, await FindLockedAsync(character, plugin, session, access, reading, cancellationToken));
            }

            if (migrated with { StateVersion = before.StateVersion } == before)
            {
                return new CharacterMigration(target, MigrationResultKind.StateKept);
            }

            return new CharacterMigration(
                target,
                MigrationResultKind.Migrated,
                migrated with { Calculation = await CalculateAsync(character, migrated, plugin, session, cancellationToken) });
        }
        catch (Exception exception) when (exception is RuleEngineException or InvalidInputException or JsonException)
        {
            return session is { LockedEntries.Count: > 0 }
                ? Waiting(target, await FindLockedAsync(character, plugin, session, access!, reading, cancellationToken))
                : Fail(character, target, exception);
        }
    }

    internal async Task ApplyAsync(
        Character character,
        CharacterMigration migration,
        MigrationTrigger trigger,
        MigrationRun? run,
        CancellationToken cancellationToken)
    {
        if (migration.Kind == MigrationResultKind.StateKept)
        {
            character.KeepStateFor(migration.Target);
            await characters.UpdateAsync(character, cancellationToken);
            return;
        }

        if (migration.Kind == MigrationResultKind.WaitingForBook)
        {
            await WaitAsync(character, migration, run, cancellationToken);
            return;
        }

        var joined = run ?? await runs.JoinAsync(
            trigger,
            MigrationSubject.Of(character.Id),
            character.CampaignId,
            character.RuleSystemId,
            migration.Target,
            cancellationToken);

        var item = Change(character, migration, joined);
        var hasBackup = item.Outcome == MigrationOutcome.Migrated;
        if (hasBackup)
        {
            // Before the character, so that no change is ever stored without its backup
            await runs.RecordAsync(item, cancellationToken);
        }

        try
        {
            await characters.UpdateAsync(character, cancellationToken);
        }
        catch (ConcurrentChangeException) when (run is null)
        {
            // The recorded item has no expiry, and nobody else sets it when the run has already finished
            await runs.LeaveAsync(joined, cancellationToken);
            throw;
        }

        if (!hasBackup)
        {
            // After the character, so that it never replaces the backup of a faster attempt
            await runs.RecordAsync(item, cancellationToken);
        }

        if (run is null)
        {
            await runs.LeaveAsync(joined, cancellationToken);
        }
    }

    private MigrationItem Change(Character character, CharacterMigration migration, MigrationRun run)
    {
        if (migration.Migrated is { } migrated)
        {
            var backup = CharacterBackup.Of(character);
            character.Migrate(migrated);
            return MigrationItem.Migrated(run.Id, backup, character);
        }

        character.HoldMigration(new MigrationHold(
            migration.Target, MigrationHoldReason.Failed, clock.GetCurrentInstant(), run.Id));
        return new MigrationItem(
            run.Id, MigrationSubject.Of(character.Id), MigrationOutcome.Failed, character.Name, migration.Message);
    }

    private async Task WaitAsync(
        Character character, CharacterMigration migration, MigrationRun? run, CancellationToken cancellationToken)
    {
        var hold = new MigrationHold(
            migration.Target, MigrationHoldReason.WaitingForBook, clock.GetCurrentInstant(), run?.Id);
        var isNew = !hold.IsSameAs(character.MigrationHold);
        if (isNew)
        {
            character.HoldMigration(hold);
        }

        if (isNew || run is not null)
        {
            // Also for an unchanged hold, because a run must notice that a faster attempt has migrated the character
            await characters.UpdateAsync(character, cancellationToken);
        }

        if (run is not null)
        {
            await runs.RecordAsync(
                new MigrationItem(
                    run.Id,
                    MigrationSubject.Of(character.Id),
                    MigrationOutcome.Waiting,
                    character.Name,
                    string.Join(", ", NamesOf(migration.Locked ?? []))),
                cancellationToken);
        }
    }

    internal static string[] NamesOf(IReadOnlyList<LockedEntry> locked) =>
        [.. locked.Select(entry => entry.NameIn(LocalizedText.Fallback)).Order(StringComparer.Ordinal)];

    private static async Task<CharacterBackup> MigrateStatesAsync(
        Character character,
        CharacterBackup before,
        CharacterRuleSession session,
        PluginVersion target,
        CancellationToken cancellationToken)
    {
        var (state, play) = before.State is { } finished
            ? await MigrateFinishedAsync(character, finished, before.Play, session, cancellationToken)
            : (null, before.Play);
        var drafts = new List<string>();
        foreach (var draft in before.Draft?.States ?? [])
        {
            drafts.Add(await MigrateDraftAsync(character, draft, session, cancellationToken));
        }

        return before with { State = state, Play = play, Draft = before.Draft?.WithStates(drafts), StateVersion = target };
    }

    private static async Task<(string State, string? Play)> MigrateFinishedAsync(
        Character character,
        string state,
        string? play,
        CharacterRuleSession session,
        CancellationToken cancellationToken)
    {
        var result = await InvokeAsync(character, CharacterPlay.AddTo(state, play), session, cancellationToken);
        result.Remove(CharacterPlay.Property, out var migratedPlay);
        result.Remove(CharacterAdditions.Property);
        CharacterState.KeepStartLevel(state, result);

        if (migratedPlay is null && CharacterPlay.Read(play).Count > 0)
        {
            throw new InvalidInputException("The migrated character has lost its play values.");
        }

        if (migratedPlay is JsonObject migratedValues)
        {
            CharacterPlay.KeepDroppedNoteGroups(CharacterPlay.Read(play), migratedValues);
            CharacterPlay.KeepDroppedInventoryOrder(CharacterPlay.Read(play), migratedValues);
            CharacterPlay.KeepDroppedCrafting(CharacterPlay.Read(play), migratedValues);
            CharacterPlay.KeepDroppedHolding(CharacterPlay.Read(play), migratedValues);
        }

        return (
            Keep(state, result, Domain.Characters.Character.StateMaxLength),
            migratedPlay is null ? play : Keep(play, migratedPlay, Domain.Characters.Character.PlayMaxLength));
    }

    private static async Task<string> MigrateDraftAsync(
        Character character, string state, CharacterRuleSession session, CancellationToken cancellationToken)
    {
        var result = await InvokeAsync(character, state, session, cancellationToken);
        result.Remove(CharacterPlay.Property);
        result.Remove(CharacterAdditions.Property);
        CharacterState.KeepStartLevel(state, result);

        return Keep(state, result, Domain.Characters.Character.StateMaxLength);
    }

    private static async Task<JsonObject> InvokeAsync(
        Character character, string state, CharacterRuleSession session, CancellationToken cancellationToken)
    {
        var request = new JsonObject
        {
            [Character] = JsonNode.Parse(state),
            [FromVersion] = character.StateVersion.Value,
        };
        var result = (await session.InvokeAsync(
            PluginOperation.Migrate,
            (RulePluginSchemas.MigrateRequest, JsonSerializer.SerializeToElement(request)),
            RulePluginSchemas.CharacterDraft,
            seed: 0,
            LocalizedText.Fallback,
            cancellationToken)).Result;
        character.RuleSystemId.EnsureSameSystem(result);

        return JsonObject.Create(result)!;
    }

    private static string Keep(string? before, JsonNode after, int maxLength)
    {
        if (before is not null && JsonNode.DeepEquals(JsonNode.Parse(before), after))
        {
            return before;
        }

        var migrated = after.ToJsonString();
        return migrated.Length <= maxLength
            ? migrated
            : throw new InvalidInputException($"The migrated character exceeds {maxLength} characters.");
    }

    private async Task<CharacterCalculation?> CalculateAsync(
        Character character,
        CharacterBackup migrated,
        RulePlugin plugin,
        CharacterRuleSession session,
        CancellationToken cancellationToken)
    {
        if (migrated.State is null)
        {
            return null;
        }

        try
        {
            return await calculator.ComputeAsync(
                CharacterAdditions.AddTo(migrated.State, character.Additions),
                migrated.Play,
                plugin,
                session,
                cancellationToken);
        }
        catch (RuleEngineException exception) when (exception.Operation == PluginOperation.DescribeRolls)
        {
            LogNotCalculated(exception, character.Id.Value);
            return character.Calculation?.AsOutdated();
        }
    }

    private static Task<IReadOnlyList<LockedEntry>> FindLockedAsync(
        Character character,
        RulePlugin plugin,
        CharacterRuleSession session,
        SourceAccess access,
        MigrationReading reading,
        CancellationToken cancellationToken) =>
        CharacterOptions.FindInLockedBooksAsync(
            session.LockedEntries, character.RuleSystemId, plugin, access, reading.Entries, cancellationToken);

    private static HashSet<string> ReferencesOf(Character character)
    {
        var ids = CharacterPlay.ReferencesOf(CharacterPlay.Read(character.Play)).ToHashSet(StringComparer.Ordinal);
        ids.UnionWith(character.Additions.Select(addition => addition.EntryId.Value));
        foreach (var state in new[] { character.State }.OfType<string>().Concat(character.Draft?.States ?? []))
        {
            ids.UnionWith(CharacterEntryReferences.Of(CharacterState.Read(state, character.RuleSystemId)));
        }

        return ids;
    }

    private static CharacterMigration Waiting(PluginVersion target, IReadOnlyList<LockedEntry> locked) =>
        new(target, MigrationResultKind.WaitingForBook, Locked: locked);

    private CharacterMigration Fail(Character character, PluginVersion target, Exception exception)
    {
        LogFailed(exception, character.Id.Value, character.StateVersion.Value, target.Value);
        return new CharacterMigration(target, MigrationResultKind.Failed, Message: exception.Message);
    }

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "Character {CharacterId} could not be migrated from {FromVersion} to {ToVersion}; it keeps its state.")]
    private partial void LogFailed(Exception exception, Guid characterId, string fromVersion, string toVersion);

    [LoggerMessage(
        Level = LogLevel.Warning, Message = "The rolls of the migrated character {CharacterId} could not be described.")]
    private partial void LogNotCalculated(Exception exception, Guid characterId);
}
