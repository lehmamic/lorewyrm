using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CompendiumReplacements(
    IReadOnlyList<ReplacementClaim> Claims, IReadOnlySet<CompendiumEntryId> Active);
