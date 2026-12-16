using DmTool.Application.Appearances;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.ChangeWorldAppearance;

public sealed record ChangeWorldAppearanceCommand(WorldId WorldId, AppearanceData Appearance) : ICommand<WorldResponse>;
