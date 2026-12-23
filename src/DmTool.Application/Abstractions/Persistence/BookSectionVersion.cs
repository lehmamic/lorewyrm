using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record BookSectionVersion(BookSectionId Id, string ContentHash, bool IsRetired = false);
