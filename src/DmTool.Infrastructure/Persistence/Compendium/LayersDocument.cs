namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record LayersDocument<TLayer>(string Id, List<TLayer> Layers);
