import { useCallback, useEffect, useState } from "react";
import { getApiErrorMessage } from "../../models/api/apiClient";
import { fetchPhysicalPoints } from "../../models/physicalPoints/physicalPointsRepository";

export default function usePhysicalPointsViewModel() {
    const [city, setCity] = useState("");
    const [points, setPoints] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        let isCurrent = true;
        const timeout = setTimeout(async () => {
            setIsLoading(true);
            setErrorMessage("");

            try {
                const loadedPoints = await fetchPhysicalPoints(
                    city,
                    controller.signal
                );
                if (isCurrent) {
                    setPoints(loadedPoints);
                }
            } catch (error) {
                if (isCurrent) {
                    setErrorMessage(
                        error?.response || error?.isAxiosError
                            ? getApiErrorMessage(error)
                            : error?.message ||
                                  "No se pudieron cargar los puntos físicos."
                    );
                }
            } finally {
                if (isCurrent) {
                    setIsLoading(false);
                }
            }
        }, 300);

        return () => {
            isCurrent = false;
            clearTimeout(timeout);
            controller.abort();
        };
    }, [city, reloadKey]);

    const toggleSelectedPoint = useCallback((pointId) => {
        setSelectedId((currentId) =>
            String(currentId) === String(pointId) ? null : pointId
        );
    }, []);

    const updateCity = useCallback((nextCity) => {
        setCity(nextCity);
        setSelectedId(null);
        setPoints([]);
        setErrorMessage("");
        setIsLoading(true);
    }, []);

    const clearCity = useCallback(() => updateCity(""), [updateCity]);

    const retry = useCallback(() => {
        setReloadKey((currentKey) => currentKey + 1);
    }, []);

    return {
        city,
        clearCity,
        errorMessage,
        isLoading,
        points,
        retry,
        selectedId,
        toggleSelectedPoint,
        updateCity,
    };
}
