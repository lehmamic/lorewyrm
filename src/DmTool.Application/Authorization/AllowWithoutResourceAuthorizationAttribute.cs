namespace DmTool.Application.Authorization;

[AttributeUsage(AttributeTargets.Class, Inherited = false)]
public sealed class AllowWithoutResourceAuthorizationAttribute(string reason) : Attribute
{
    public string Reason { get; } = reason;
}
