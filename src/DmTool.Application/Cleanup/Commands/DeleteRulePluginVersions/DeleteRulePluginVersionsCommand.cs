using Mediator;

namespace DmTool.Application.Cleanup.Commands.DeleteRulePluginVersions;

public sealed record DeleteRulePluginVersionsCommand(IReadOnlyList<string> Ids) : ICommand<CleanupResponse>;
