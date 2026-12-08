using System.Xml.Linq;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.Infrastructure.DataProtection;

public sealed class DataProtectionKeyStore(IMongoDatabase database)
{
    public const string CollectionName = "dataProtectionKeys";

    private readonly IMongoCollection<DataProtectionKeyDocument> _keys =
        database.GetCollection<DataProtectionKeyDocument>(CollectionName);

    public IReadOnlyCollection<XElement> GetAll() =>
        _keys.AsQueryable().ToList().Select(key => XElement.Parse(key.Xml)).ToArray();

    public void Store(XElement element, string friendlyName) =>
        _keys.InsertOne(
            new DataProtectionKeyDocument(
                ObjectId.GenerateNewId(), friendlyName, element.ToString(SaveOptions.DisableFormatting)));
}
