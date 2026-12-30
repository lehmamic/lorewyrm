using Microsoft.Extensions.Compliance.Classification;

namespace DmTool.Application.Logging;

/// <summary>Marks a log parameter with content of a campaign, a world or a book. The server erases its value from every log.</summary>
[AttributeUsage(AttributeTargets.Parameter)]
public sealed class PrivateContentAttribute() : DataClassificationAttribute(new DataClassification("Lorewyrm", "PrivateContent"));
