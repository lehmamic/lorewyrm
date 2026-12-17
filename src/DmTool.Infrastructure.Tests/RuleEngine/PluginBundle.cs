using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

internal sealed record PluginBundle(
    string Id, RulePluginScript Script, IRuleEntrySource Entries, IReadOnlyList<GoldenCase> Cases);
