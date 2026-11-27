namespace DmTool.Domain;

public abstract class Entity<TId>
    where TId : struct
{
    public TId Id { get; protected init; }
}
