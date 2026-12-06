namespace Commerce.Api.Infrastructure;

public static class StorefrontCors
{
    public const string PolicyName = "storefront";

    public static IServiceCollection AddStorefrontCors(this IServiceCollection services) =>
        services.AddCors(options => options.AddPolicy(PolicyName, policy => policy
            .WithOrigins("http://127.0.0.1:4200", "http://localhost:4200")
            .AllowAnyHeader()
            .WithMethods("GET", "POST", "PUT", "DELETE")
            .WithExposedHeaders(CorrelationMiddleware.HeaderName)));
}
