using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Cleanup;

public sealed record CleanedUpPlugin(RulePlugin Plugin) : CleanedUpItem;
