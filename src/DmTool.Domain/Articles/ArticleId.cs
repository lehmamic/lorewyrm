using Vogen;

namespace DmTool.Domain.Articles;

[ValueObject<Guid>]
public readonly partial struct ArticleId
{
    public static ArticleId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("An article id must not be empty.") : Validation.Ok;
}
