using Microsoft.Extensions.Compliance.Classification;

namespace DmTool.Application.Logging;

[AttributeUsage(AttributeTargets.Parameter)]
public sealed class PrivateContentAttribute() : DataClassificationAttribute(new DataClassification("Lorewyrm", "PrivateContent"));
