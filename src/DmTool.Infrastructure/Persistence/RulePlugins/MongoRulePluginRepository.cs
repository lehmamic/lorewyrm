using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed class MongoRulePluginRepository(IMongoDatabase database) : IRulePluginRepository
{
    private readonly IMongoCollection<RulePluginDocument> _plugins =
        database.GetCollection<RulePluginDocument>(RulePluginDocument.CollectionName);

    public async Task<RulePlugin?> FindByIdAsync(RulePluginId id, CancellationToken cancellationToken)
    {
        var document = await _plugins.Find(plugin => plugin.Id == id.Value).FirstOrDefaultAsync(cancellationToken);
        return document?.ToRulePlugin();
    }

    public async Task<IReadOnlyList<RulePlugin>> ListAsync(CancellationToken cancellationToken)
    {
        var documents = await _plugins.Find(_ => true).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToRulePlugin())];
    }

    public async Task<IReadOnlyList<RulePlugin>> ListBySystemAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var documents = await _plugins.Find(plugin => plugin.SystemId == systemId.Value).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToRulePlugin())];
    }

    public Task AddAsync(RulePlugin plugin, CancellationToken cancellationToken) =>
        _plugins.InsertOneAsync(RulePluginDocument.From(plugin), cancellationToken: cancellationToken);
}
