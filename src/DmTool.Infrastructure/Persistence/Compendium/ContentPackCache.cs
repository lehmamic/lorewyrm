using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class ContentPackCache
{
    private volatile IReadOnlyDictionary<ContentPackKey, ContentPack> _packs = new Dictionary<ContentPackKey, ContentPack>();

    public IReadOnlyDictionary<ContentPackKey, ContentPack> Packs
    {
        get => _packs;
        set => _packs = value;
    }
}
