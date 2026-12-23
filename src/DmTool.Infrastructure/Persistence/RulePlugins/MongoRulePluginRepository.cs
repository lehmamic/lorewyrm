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

    private async Task<IReadOnlyList<RulePlugin>> LoadAsync(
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

        return
        [
            .. keys
                .Select(key => plugins.GetValueOrDefault(key.Id) ?? cache.Find(key.Id, key.ContentHash))
                .OfType<RulePlugin>(),
        ];
    }
}
