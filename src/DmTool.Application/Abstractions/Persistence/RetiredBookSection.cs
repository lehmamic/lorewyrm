using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record RetiredBookSection(BookSection Section, Instant RetiredAt);
