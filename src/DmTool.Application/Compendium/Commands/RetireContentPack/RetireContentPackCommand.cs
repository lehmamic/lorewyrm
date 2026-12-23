using Mediator;

namespace DmTool.Application.Compendium.Commands.RetireContentPack;

public sealed record RetireContentPackCommand(string PackId, string Locale = "en") : ICommand<ContentPackResponse>;
