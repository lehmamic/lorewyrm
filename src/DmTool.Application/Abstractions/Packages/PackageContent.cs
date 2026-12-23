using DmTool.Application.Abstractions.Compendium;

namespace DmTool.Application.Abstractions.Packages;

public sealed record PackageContent(
    string? Manifest,
    string? Script,
    string? Pack,
    string? GoldenCases,
    IReadOnlyDictionary<string, byte[]> Images,
    IReadOnlyList<ContentPackBundle> Compendium);
