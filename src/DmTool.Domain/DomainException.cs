namespace DmTool.Domain;

public sealed class DomainException : Exception
{
    internal DomainException(string message)
        : base(message)
    {
    }
}
