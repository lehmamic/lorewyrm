using DmTool.Domain.Compendium;

namespace DmTool.Application.Cleanup;

public sealed record CleanedUpPack(ContentPack Former, bool IsDeleted) : CleanedUpItem;
