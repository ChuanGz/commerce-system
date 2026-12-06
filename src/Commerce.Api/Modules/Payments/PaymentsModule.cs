namespace Commerce.Api.Modules.Payments;

/// <summary>Payment boundary, separate from the legacy PaymentSimulation.</summary>
public interface IPaymentProvider
{
    string Name { get; }
}

/// <summary>Deterministic local adapter stub. Behavior arrives in ECOM-06.</summary>
public sealed class LocalPaymentAdapter : IPaymentProvider
{
    public string Name => "local";
}

public static class PaymentsModule
{
    public static IServiceCollection AddPaymentsModule(this IServiceCollection services) =>
        services.AddScoped<IPaymentProvider, LocalPaymentAdapter>();
}
