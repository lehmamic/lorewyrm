using DmTool.Application.Abstractions.Persistence;

namespace DmTool.Application.Cleanup;

public sealed record CleanedUpSection(RetiredBookSection Section) : CleanedUpItem;
