namespace Commerce.Api.Modules.Fulfillment;

public interface IShipmentProvider
{
    string Name { get; }
}

/// <summary>Deterministic local shipment stub. Behavior arrives in ECOM-07.</summary>
public sealed class LocalShipmentStub : IShipmentProvider
{
    public string Name => "local";
}

public static class FulfillmentModule
{
    public static IServiceCollection AddFulfillmentModule(this IServiceCollection services) =>
        services.AddScoped<IShipmentProvider, LocalShipmentStub>();

    public static IEndpointRouteBuilder MapFulfillmentEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapOperatorEndpoints();
        return app;
    }
}
