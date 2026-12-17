using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CompendiumPage(IReadOnlyList<CompendiumEntry> Entries, int TotalCount);
