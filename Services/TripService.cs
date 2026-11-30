using Dapper;
using SmartFuelCalculator.Data;
using SmartFuelCalculator.Models;

namespace SmartFuelCalculator.Services;

/// <summary>
/// Rota ve yakıt hesaplama geçmişi işlemlerini yöneten servis.
/// </summary>
public class TripService
{
    private readonly DatabaseInitializer _db;

    public TripService(DatabaseInitializer db)
    {
        _db = db;
    }

    public async Task<IEnumerable<TripCalculation>> GetAllAsync(int? vehicleId = null)
    {
        using var conn = _db.CreateConnection();
        const string baseSql = """
            SELECT
                t.Id,
                t.VehicleId,
                v.Name AS VehicleName,
                v.FuelType AS VehicleFuelType,
                t.OriginAddress,
                t.DestinationAddress,
                t.DistanceKm,
                t.NormalDurationText,
                t.TrafficDurationText,
                t.TrafficMultiplier,
                t.ElevationGainMeters,
                t.ElevationMultiplier,
                t.FuelPricePerUnit,
                t.ExtraCost,
                t.PassengerCount,
                t.TotalFuelConsumed,
                t.TotalCost,
                t.IsRoundTrip,
                t.Notes,
                t.CreatedAt
            FROM TripCalculations t
            INNER JOIN Vehicles v ON t.VehicleId = v.Id
            """;

        if (vehicleId.HasValue)
        {
            return await conn.QueryAsync<TripCalculation>(
                $"{baseSql} WHERE t.VehicleId = @VehicleId ORDER BY t.Id DESC;",
                new { VehicleId = vehicleId.Value });
        }

        return await conn.QueryAsync<TripCalculation>($"{baseSql} ORDER BY t.Id DESC;");
    }

    public async Task<TripCalculation> CreateAsync(CreateTripDto dto)
    {
        using var conn = _db.CreateConnection();
        var createdAt = DateTime.UtcNow.ToString("o");
        const string sql = """
            INSERT INTO TripCalculations (
                VehicleId, OriginAddress, DestinationAddress, DistanceKm,
                NormalDurationText, TrafficDurationText, TrafficMultiplier,
                ElevationGainMeters, ElevationMultiplier, FuelPricePerUnit,
                ExtraCost, PassengerCount, TotalFuelConsumed, TotalCost,
                IsRoundTrip, Notes, CreatedAt
            )
            VALUES (
                @VehicleId, @OriginAddress, @DestinationAddress, @DistanceKm,
                @NormalDurationText, @TrafficDurationText, @TrafficMultiplier,
                @ElevationGainMeters, @ElevationMultiplier, @FuelPricePerUnit,
                @ExtraCost, @PassengerCount, @TotalFuelConsumed, @TotalCost,
                @IsRoundTrip, @Notes, @CreatedAt
            );
            SELECT last_insert_rowid();
            """;

        var id = await conn.ExecuteScalarAsync<int>(sql, new
        {
            dto.VehicleId,
            OriginAddress = (dto.OriginAddress ?? string.Empty).Trim(),
            DestinationAddress = (dto.DestinationAddress ?? string.Empty).Trim(),
            dto.DistanceKm,
            dto.NormalDurationText,
            dto.TrafficDurationText,
            dto.TrafficMultiplier,
            dto.ElevationGainMeters,
            dto.ElevationMultiplier,
            dto.FuelPricePerUnit,
            dto.ExtraCost,
            PassengerCount = Math.Max(1, dto.PassengerCount),
            dto.TotalFuelConsumed,
            dto.TotalCost,
            IsRoundTrip = dto.IsRoundTrip ? 1 : 0,
            dto.Notes,
            CreatedAt = createdAt
        });

        const string fetchSql = """
            SELECT
                t.*, v.Name AS VehicleName, v.FuelType AS VehicleFuelType
            FROM TripCalculations t
            INNER JOIN Vehicles v ON t.VehicleId = v.Id
            WHERE t.Id = @Id;
            """;

        return await conn.QuerySingleAsync<TripCalculation>(fetchSql, new { Id = id });
    }

    public async Task<bool> DeleteAsync(int id)
    {
        using var conn = _db.CreateConnection();
        const string sql = "DELETE FROM TripCalculations WHERE Id = @Id;";
        var affected = await conn.ExecuteAsync(sql, new { Id = id });
        return affected > 0;
    }
}
