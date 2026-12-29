using System.Linq.Expressions;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed class MongoRulePluginRepository(IMongoDatabase database, RulePluginCache cache) : IRulePluginRepository
{
    private readonly IMongoCollection<RulePluginDocument> _plugins =
        database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName);

    private readonly IMongoCollection<RemovedRulePluginDocument> _removed =
        database.GetCollection<RemovedRulePluginDocument>(RemovedRulePluginDocument.CollectionName);

    public async Task<RulePlugin?> FindByIdAsync(RulePluginId id, CancellationToken cancellationToken) =>
        (await LoadAsync(plugin => plugin.Id == id.Value, cancellationToken)).SingleOrDefault();

    public Task<IReadOnlyList<RulePlugin>> ListAsync(CancellationToken cancellationToken) =>
        LoadAsync(_ => true, cancellationToken);

    public Task<IReadOnlyList<RulePlugin>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken) =>
        LoadAsync(plugin => plugin.SystemId == systemId.Value, cancellationToken);

    public async Task<IReadOnlyList<InstalledRulePlugin>> ListInstalledAsync(CancellationToken cancellationToken)
    {
        var plugins = await _plugins.Find(_ => true)
            .Project(plugin => new { plugin.SystemId, plugin.Version, plugin.Api })
            .ToListAsync(cancellationToken);

        return
        [
            .. plugins.Select(plugin => new InstalledRulePlugin(
                RuleSystemId.From(plugin.SystemId), PluginVersion.From(plugin.Version), ApiVersion.From(plugin.Api))),
        ];
    }

    public Task AddAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        _plugins.InsertOneAsync(RulePluginDocument.From(plugin), cancellationToken: cancellationToken);

    public Task ReplaceAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        _plugins.ReplaceOneAsync(
            document => document.Id == plugin.Id.Value, RulePluginDocument.From(plugin), cancellationToken: cancellationToken);

    public async Task<RemovedRulePlugin?> FindRemovedAsync(RulePluginId id, CancellationToken cancellationToken) =>
        (await _removed.Find(removed => removed.Id == id.Value).SingleOrDefaultAsync(cancellationToken))?.ToRemovedRulePlugin();

    public async Task<IReadOnlyList<RemovedRulePlugin>> ListRemovedWithClaimsAsync(
        RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var prefix = $"{systemId.Value}@";
        var documents = await _removed
            .Find(removed => removed.Id.StartsWith(prefix) && removed.Claims != null)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToRemovedRulePlugin())];
    }

    public async Task RemoveAsync(RemovedRulePlugin removed, CancellationToken cancellationToken)
    {
        var document = RemovedRulePluginDocument.From(removed);
        await _removed.ReplaceOneAsync(
            existing => existing.Id == document.Id, document, new ReplaceOptions { IsUpsert = true }, cancellationToken);
        await _plugins.DeleteOneAsync(plugin => plugin.Id == document.Id, cancellationToken);
        cache.Remove(document.Id);
    }

    public async Task RestoreAsync(RulePlugin plugin, CancellationToken cancellationToken)
    {
        var id = plugin.Id.Value;
        if (!await _plugins.Find(existing => existing.Id == id).AnyAsync(cancellationToken))
        {
            await AddAsync(plugin, cancellationToken);
        }

        await _removed.DeleteOneAsync(removed => removed.Id == id, cancellationToken);
    }

    private async Task<IReadOnlyList<RulePlugin>> LoadAsync(
        Expression<Func<RulePluginDocument, bool>> filter, CancellationToken cancellationToken)
    {
        var (plugins, isComplete) = await TryLoadAsync(filter, cancellationToken);

        // Why: a version deleted between the two reads was replaced by one that the first read may not have seen.
        return isComplete ? plugins : (await TryLoadAsync(filter, cancellationToken)).Plugins;
    }

    private async Task<(IReadOnlyList<RulePlugin> Plugins, bool IsComplete)> TryLoadAsync(
        Expression<Func<RulePluginDocument, bool>> filter, CancellationToken cancellationToken)
    {
        var keys = await _plugins.Find(filter)
            .Project(plugin => new RulePluginKey(plugin.Id, plugin.ContentHash))
            .ToListAsync(cancellationToken);
        var missing = keys.Where(key => cache.Find(key.Id, key.ContentHash) is null).Select(key => key.Id).ToList();
        var loaded = missing.Count == 0
            ? []
            : await _plugins.Find(plugin => missing.Contains(plugin.Id)).ToListAsync(cancellationToken);
        var plugins = loaded.Select(document => document.ToRulePlugin()).ToDictionary(plugin => plugin.Id.Value);
        foreach (var plugin in plugins.Values)
        {
            cache.Keep(plugin);
        }

        RulePlugin[] found =
        [
            .. keys
                .Select(key => plugins.GetValueOrDefault(key.Id) ?? cache.Find(key.Id, key.ContentHash))
                .OfType<RulePlugin>(),
        ];

        return (found, found.Length == keys.Count);
    }
}
