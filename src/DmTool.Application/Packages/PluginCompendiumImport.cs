using DmTool.Application.Compendium.Commands.ImportContentPack;

namespace DmTool.Application.Packages;

internal sealed record PluginCompendiumImport(IReadOnlyList<ContentPackImport> Imports, IReadOnlyList<string> Problems);
