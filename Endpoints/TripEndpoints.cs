using SmartFuelCalculator.Models;
using SmartFuelCalculator.Services;

namespace SmartFuelCalculator.Endpoints;

public static class TripEndpoints
{
    public static IEndpointRouteBuilder MapTripEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/trips");

        group.MapGet("/", async (int? vehicleId, TripService service) =>
            Results.Ok(await service.GetAllAsync(vehicleId)));

        group.MapPost("/", async (CreateTripDto dto, TripService tripService, VehicleService vehicleService) =>
        {
            if (dto.DistanceKm <= 0 || dto.FuelPricePerUnit <= 0)
                return Results.BadRequest(new { message = "Mesafe ve yakıt fiyatı 0'dan büyük olmalıdır." });

            var vehicle = await vehicleService.GetByIdAsync(dto.VehicleId);
            if (vehicle is null)
                return Results.BadRequest(new { message = "Seçilen araç bulunamadı." });

            var created = await tripService.CreateAsync(dto);
            return Results.Created($"/api/trips/{created.Id}", created);
        });

        group.MapDelete("/{id:int}", async (int id, TripService service) =>
        {
            var deleted = await service.DeleteAsync(id);
            return deleted ? Results.NoContent() : Results.NotFound();
        });

        return app;
    }
}
