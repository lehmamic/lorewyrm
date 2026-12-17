using Mediator;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed record ImportContentPackCommand(string Pack, IReadOnlyDictionary<string, byte[]> Images)
    : ICommand<ImportContentPackResponse>;
