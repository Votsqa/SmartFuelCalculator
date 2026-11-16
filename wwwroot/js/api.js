const API_BASE = '/api';

async function request(url, options = {}) {
    const response = await fetch(`${API_BASE}${url}`, {
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        },
        ...options
    });

    if (!response.ok) {
        let errorMessage = `İstek başarısız oldu (${response.status})`;
        try {
            const data = await response.json();
            if (data?.message) errorMessage = data.message;
        } catch {
            // JSON olmayan hata gövdesi
        }
        throw new Error(errorMessage);
    }

    if (response.status === 204) return null;
    return response.json();
}

export const api = {
    // Araçlar
    getVehicles: () => request('/vehicles'),
    createVehicle: (payload) => request('/vehicles', { method: 'POST', body: JSON.stringify(payload) }),
    updateVehicle: (id, payload) => request(`/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteVehicle: (id) => request(`/vehicles/${id}`, { method: 'DELETE' }),

    // Yolculuklar
    getTrips: (vehicleId = null) => {
        const query = vehicleId ? `?vehicleId=${encodeURIComponent(vehicleId)}` : '';
        return request(`/trips${query}`);
    },
    createTrip: (payload) => request('/trips', { method: 'POST', body: JSON.stringify(payload) }),
    deleteTrip: (id) => request(`/trips/${id}`, { method: 'DELETE' }),

    // Dashboard
    getDashboardStats: () => request('/dashboard/stats')
};
