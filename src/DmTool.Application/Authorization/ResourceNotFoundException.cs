namespace DmTool.Application.Authorization;

public sealed class ResourceNotFoundException(string resource) : Exception($"The {resource} was not found.")
{
    public string Resource { get; } = resource;
}
