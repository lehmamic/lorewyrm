using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed record PluginPackRules(string Folder, RuleSystemId? SystemId)
{
    public IEnumerable<string> Problems(ContentPackId packId, RuleSystemId systemId, IEnumerable<ContentSource> sources)
    {
        if (packId.Value != Folder)
        {
            yield return $"the folder must be named like the id of the pack ({packId})";
        }

        if (SystemId is { } expected && systemId != expected)
        {
            yield return $"the pack belongs to the rule system '{systemId}', the plugin to '{expected}'";
        }

        foreach (var source in sources.Where(source => source.Kind != SourceKind.Srd))
        {
            yield return $"the source {source.Id} must be of the kind srd, a plugin contains no books";
        }
    }
}
