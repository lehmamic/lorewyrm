using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.UpdateWorld;

public sealed record UpdateWorldCommand(WorldId WorldId, string Name, string? Description, string? SettingNotes)
    : ICommand<WorldResponse>;
