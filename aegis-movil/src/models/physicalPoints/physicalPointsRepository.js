import { getPhysicalPoints } from "../api/apiClient";

export async function fetchPhysicalPoints(city, signal) {
    const params = { per_page: 50 };
    const normalizedCity = city.trim();
    if (normalizedCity) {
        params.ciudad = normalizedCity;
    }

    const response = await getPhysicalPoints(params, { signal });
    const points = response.data?.data;

    if (!Array.isArray(points)) {
        throw new Error("La API no devolvió una lista válida de puntos físicos.");
    }

    return points;
}
