using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record BookContentPage(IReadOnlyList<BookSection> Sections, int TotalCount);
