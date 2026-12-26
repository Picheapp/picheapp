type Point = [number, number];
type Problem = 'unavailable' | 'denied' | 'imprecise' | 'outside';
type NearbyPosition = { point: Point; error?: never } | { error: Problem; point?: never };

export const NEARBY_MESSAGES: Record<Problem, string> = {
  unavailable: 'No pudimos obtener tu ubicación. Intenta otra vez o elige tu zona manualmente.',
  denied: 'Permite el acceso a tu ubicación en el navegador o elige tu zona manualmente.',
  imprecise: 'No pudimos obtener una ubicación precisa. Activa Ubicación precisa e intenta otra vez.',
  outside: 'El dispositivo reportó una ubicación fuera de Puerto Rico. Revisa el permiso de ubicación o elige tu zona manualmente.',
};

// A broad service area, not a municipal boundary. Includes the outlying islands
// and the coast, but never treats a mainland US fix as a location for PR results.
export function isPuertoRicoPoint(lat: number, lng: number): boolean {
  return lat >= 17.8 && lat <= 18.65 && lng >= -68.05 && lng <= -65.15;
}

export function requestNearbyPosition(geo: Pick<Geolocation, 'getCurrentPosition'> | undefined): Promise<NearbyPosition> {
  if (!geo) return Promise.resolve({ error: 'unavailable' });
  return new Promise(resolve => {
    try {
      geo.getCurrentPosition(({ coords, timestamp }) => {
        const { latitude, longitude, accuracy } = coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return resolve({ error: 'unavailable' });
        if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 3000 || Date.now() - timestamp > 60_000) {
          return resolve({ error: 'imprecise' });
        }
        if (!isPuertoRicoPoint(latitude, longitude)) return resolve({ error: 'outside' });
        resolve({ point: [latitude, longitude] });
      }, error => resolve({ error: error.code === 1 ? 'denied' : 'unavailable' }), {
        enableHighAccuracy: true, maximumAge: 0, timeout: 15_000,
      });
    } catch {
      resolve({ error: 'unavailable' });
    }
  });
}
