using System.Xml.Linq;
using DmTool.Infrastructure.DataProtection;
using Microsoft.AspNetCore.DataProtection.Repositories;

namespace DmTool.Server.DataProtection;

internal sealed class MongoXmlRepository(DataProtectionKeyStore store) : IXmlRepository
{
    public IReadOnlyCollection<XElement> GetAllElements() => store.GetAll();

    public void StoreElement(XElement element, string friendlyName) => store.Store(element, friendlyName);
}
