using DmTool.Application.Compendium.Commands.ImportContentPack;
using Mediator;

namespace DmTool.Application.Compendium.Commands.UploadContentPack;

public sealed record UploadContentPackCommand(Stream Archive) : ICommand<ImportContentPackResponse>;
