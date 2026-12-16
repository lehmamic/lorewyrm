using System.ComponentModel;
using DmTool.Application.Appearances;
using DmTool.Application.RuleSystems;
using DmTool.Application.RuleSystems.Queries.ListRuleSystems;
using DmTool.Application.Worlds;
using DmTool.Application.Worlds.Commands.CreateWorld;
using DmTool.Application.Worlds.Queries.GetWorld;
using DmTool.Application.Worlds.Queries.ListMyWorlds;
using DmTool.Domain.Appearances;
using DmTool.Domain.Worlds;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class WorldTools(IMediator mediator)
{
    [McpServerTool(Name = "list_worlds", ReadOnly = true)]
    [Description("Lists the worlds the signed-in user owns or contributes to.")]
    public async Task<IReadOnlyList<WorldResponse>> ListWorlds(CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new ListMyWorldsQuery(), cancellationToken));

    [McpServerTool(Name = "get_world", ReadOnly = true)]
    [Description("Returns one world by its id.")]
    public async Task<WorldResponse> GetWorld(
        [Description("The id of the world (a UUID).")] Guid worldId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new GetWorldQuery(WorldId.From(worldId)), cancellationToken));

    [McpServerTool(Name = "list_rule_systems", ReadOnly = true)]
    [Description("Lists the rule systems with their status (only active ones can be used) and official settings.")]
    public async Task<IReadOnlyList<RuleSystemResponse>> ListRuleSystems(CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new ListRuleSystemsQuery(), cancellationToken));

    [McpServerTool(Name = "create_world")]
    [Description("Creates an own world, or an official setting of a rule system (an existing one of the user is reused).")]
    public async Task<WorldResponse> CreateWorld(
        [Description("Own or OfficialSetting.")] WorldKind kind,
        [Description("The name of an own world.")] string? name = null,
        [Description("The rule system id of an official setting, e.g. dnd-2024.")] string? ruleSystemId = null,
        [Description("The name of the official setting, e.g. Eberron.")] string? settingName = null,
        [Description("An optional description in Markdown.")] string? description = null,
        [Description("The colour of the world.")] AppearanceColor color = AppearanceColor.Indigo,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CreateWorldCommand(
                new WorldDraft(kind, name, ruleSystemId, settingName, description, new AppearanceData(color, null))),
            cancellationToken));
}
