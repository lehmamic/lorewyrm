using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record ReferencingDocument(Guid Id, IReferencesEntries Document);
