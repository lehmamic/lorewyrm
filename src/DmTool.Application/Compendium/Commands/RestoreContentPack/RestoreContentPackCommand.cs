using Mediator;

namespace DmTool.Application.Compendium.Commands.RestoreContentPack;

public sealed record RestoreContentPackCommand(string PackId, string Locale = "en") : ICommand<ContentPackResponse>;
