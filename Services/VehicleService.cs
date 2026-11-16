using Dapper;
using SmartFuelCalculator.Data;
using SmartFuelCalculator.Models;

namespace SmartFuelCalculator.Services;

/// <summary>
/// Araç CRUD işlemlerini yöneten servis.
/// </summary>
public class VehicleService
{
    private readonly DatabaseInitializer _db;

    public VehicleService(DatabaseInitializer db)
    {
        _db = db;
    }

    public async Task<IEnumerable<Vehicle>> GetAllAsync()
    {
        using var conn = _db.CreateConnection();
        const string sql = """
            SELECT Id, Name, FuelType, AvgConsumptionPer100Km, CreatedAt
            FROM Vehicles
            ORDER BY Id DESC;
            """;
        return await conn.QueryAsync<Vehicle>(sql);
    }

    public async Task<Vehicle?> GetByIdAsync(int id)
    {
        using var conn = _db.CreateConnection();
        const string sql = """
            SELECT Id, Name, FuelType, AvgConsumptionPer100Km, CreatedAt
            FROM Vehicles
            WHERE Id = @Id;
            """;
        return await conn.QuerySingleOrDefaultAsync<Vehicle>(sql, new { Id = id });
    }

    public async Task<Vehicle> CreateAsync(VehicleUpsertDto dto)
    {
        using var conn = _db.CreateConnection();
        var createdAt = DateTime.UtcNow.ToString("o");
        const string sql = """
            INSERT INTO Vehicles (Name, FuelType, AvgConsumptionPer100Km, CreatedAt)
            VALUES (@Name, @FuelType, @AvgConsumptionPer100Km, @CreatedAt);
            SELECT last_insert_rowid();
            """;
        var id = await conn.ExecuteScalarAsync<int>(sql, new
        {
            Name = dto.Name.Trim(),
            FuelType = dto.FuelType.Trim(),
            dto.AvgConsumptionPer100Km,
            CreatedAt = createdAt
        });

        return new Vehicle
        {
            Id = id,
            Name = dto.Name.Trim(),
            FuelType = dto.FuelType.Trim(),
            AvgConsumptionPer100Km = dto.AvgConsumptionPer100Km,
            CreatedAt = createdAt
        };
    }

    public async Task<bool> UpdateAsync(int id, VehicleUpsertDto dto)
    {
        using var conn = _db.CreateConnection();
        const string sql = """
            UPDATE Vehicles
            SET Name = @Name,
                FuelType = @FuelType,
                AvgConsumptionPer100Km = @AvgConsumptionPer100Km
            WHERE Id = @Id;
            """;
        var affected = await conn.ExecuteAsync(sql, new
        {
            Id = id,
            Name = dto.Name.Trim(),
            FuelType = dto.FuelType.Trim(),
            dto.AvgConsumptionPer100Km
        });
        return affected > 0;
    }

    public async Task<bool> DeleteAsync(int id)
    {
        using var conn = _db.CreateConnection();
        const string sql = "DELETE FROM Vehicles WHERE Id = @Id;";
        var affected = await conn.ExecuteAsync(sql, new { Id = id });
        return affected > 0;
    }
}
