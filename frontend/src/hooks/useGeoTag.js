import { useCallback, useEffect, useState } from "react";

const INITIAL = {
  status: "locating",
  latitude: null,
  longitude: null,
  altitude: null,
  fixedAt: null,
  error: null,
};

/**
 * Geo-tag captured with the photo (PRD §6.2): latitude, longitude, altitude.
 * The capture time is recorded by the caller at shutter time.
 */
export function useGeoTag() {
  const [geo, setGeo] = useState(INITIAL);

  const request = useCallback(() => {
    if (!navigator.geolocation) {
      setGeo({ ...INITIAL, status: "unavailable", error: "This browser cannot share your location." });
      return;
    }
    setGeo((current) => ({ ...current, status: "locating", error: null }));
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setGeo({
          status: "ready",
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          altitude: typeof position.coords.altitude === "number" ? position.coords.altitude : null,
          fixedAt: new Date().toISOString(),
          error: null,
        }),
      (error) =>
        setGeo({
          ...INITIAL,
          status: "unavailable",
          error:
            error.code === error.PERMISSION_DENIED
              ? "Location permission is off."
              : "Your location could not be found.",
        }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  useEffect(() => {
    request();
  }, [request]);

  return { geo, request };
}
