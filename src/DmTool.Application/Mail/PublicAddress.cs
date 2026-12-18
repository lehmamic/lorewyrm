namespace DmTool.Application.Mail;

public sealed class PublicAddress
{
    private readonly Uri _root;

    public PublicAddress(string? url)
    {
        _root = Uri.TryCreate(url, UriKind.Absolute, out var root) && root.Scheme is ("https" or "http")
            ? root
            : throw new InvalidOperationException("The public address of the app must be an absolute http or https URL.");
    }

    public string LinkTo(string path) => new Uri(_root, path).AbsoluteUri;
}
