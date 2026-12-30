using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using Microsoft.Extensions.Logging;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed partial class RulesContentCache(
    IMongoDatabase database, ContentPackWriteLock writeLock, IClock clock, ILogger<RulesContentCache> logger)
{
    public static readonly Duration CheckInterval = Duration.FromSeconds(1);

    // A server of a former release writes without a new version
    public static readonly Duration MaxAge = Duration.FromMinutes(10);

    private readonly IMongoCollection<RulesContentVersionDocument> _versions =
        database.GetCollection<RulesContentVersionDocument>(RulesContentVersionDocument.CollectionName);

    private readonly Lock _gate = new();
    private KnownRulesContent? _known;
    private Instant _checkedAt;
    private Task<KnownRulesContent>? _check;

    public async Task<T> GetAsync<T>(
        object key, Func<CancellationToken, Task<T>> load, CancellationToken cancellationToken, bool isLarge = false)
    {
        // What a writer reads it may write back, so it must not be older than the database
        if (writeLock.IsHeldByCaller)
        {
            return await load(cancellationToken);
        }

        var known = await GetKnownAsync(cancellationToken);
        var value = await (isLarge ? known.LargeValues : known.Values)
            .GetOrAdd(key, () => Task.Run<object?>(async () => await load(CancellationToken.None)))
            .WaitAsync(cancellationToken);
        return (T)value!;
    }

    public async Task<IReadOnlyList<CompendiumEntry>> FindEntriesAsync(
        IReadOnlyCollection<CompendiumEntryId> ids,
        Func<IReadOnlyCollection<CompendiumEntryId>, CancellationToken, Task<IReadOnlyList<CompendiumEntry>>> load,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        if (writeLock.IsHeldByCaller)
        {
            return await load(ids, cancellationToken);
        }

        var known = await GetKnownAsync(cancellationToken);
        var missing = new List<CompendiumEntryId>();
        var loaded = new TaskCompletionSource<Dictionary<CompendiumEntryId, CompendiumEntry>>(
            TaskCreationOptions.RunContinuationsAsynchronously);
        Task<CompendiumEntry?>[] entries = [.. ids.Distinct().Select(id => known.Entries.GetOrAdd(id, () => LoadWithOthersAsync(id)))];
        if (missing.Count > 0)
        {
            _ = Task.Run(LoadMissingAsync, CancellationToken.None);
        }

        return [.. (await Task.WhenAll(entries).WaitAsync(cancellationToken)).OfType<CompendiumEntry>()];

        async Task<CompendiumEntry?> LoadWithOthersAsync(CompendiumEntryId id)
        {
            missing.Add(id);
            return (await loaded.Task).GetValueOrDefault(id);
        }

        async Task LoadMissingAsync()
        {
            try
            {
                loaded.SetResult((await load(missing, CancellationToken.None)).ToDictionary(entry => entry.Id));
            }
            catch (Exception exception)
            {
                loaded.SetException(exception);
            }
        }
    }

    public async Task ChangeAsync(Func<Task> write)
    {
        try
        {
            await write();
        }
        finally
        {
            await StartNewVersionAsync();
        }
    }

    private async Task<KnownRulesContent> GetKnownAsync(CancellationToken cancellationToken)
    {
        Task<KnownRulesContent> check;
        lock (_gate)
        {
            if (_known is { } known && clock.GetCurrentInstant() - _checkedAt < CheckInterval)
            {
                return known;
            }

            if (_check is null or { IsCompleted: true })
            {
                var former = _known;
                _check = Task.Run(() => CheckAsync(former));
            }

            check = _check;
        }

        return await check.WaitAsync(cancellationToken);
    }

    private async Task<KnownRulesContent> CheckAsync(KnownRulesContent? former)
    {
        var now = clock.GetCurrentInstant();
        var stored = await _versions.Find(version => version.Id == RulesContentVersionDocument.CurrentId).FirstOrDefaultAsync();
        lock (_gate)
        {
            // Otherwise a write of this server ended meanwhile, and its version is newer than the one read here
            if (_known is null || _known == former)
            {
                _checkedAt = now;
                if (_known is null || _known.Version != stored?.Version || now - _known.Since >= MaxAge)
                {
                    _known = new KnownRulesContent(stored?.Version, now);
                }
            }

            return _known;
        }
    }

    private async Task StartNewVersionAsync()
    {
        var version = new RulesContentVersionDocument(RulesContentVersionDocument.CurrentId, Guid.NewGuid().ToString("N"));
        try
        {
            await _versions.ReplaceOneAsync(
                stored => stored.Id == version.Id, version, new ReplaceOptions { IsUpsert = true }, CancellationToken.None);
        }
        catch (Exception exception) when (exception is MongoException or TimeoutException)
        {
            LogNotMarked(exception);
        }

        lock (_gate)
        {
            _checkedAt = clock.GetCurrentInstant();
            _known = new KnownRulesContent(version.Version, _checkedAt);
        }
    }

    [LoggerMessage(
        Level = LogLevel.Error,
        Message = "A change of the rules content could not be announced, other servers may show the former content for 10 minutes.")]
    private partial void LogNotMarked(Exception exception);
}
