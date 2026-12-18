using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record BookSectionVersion(BookSectionId Id, ContentPackId PackId, string ContentHash);
