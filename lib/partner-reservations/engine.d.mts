export type Restaurant = 'patio-borincano' | 'brisa-del-muelle';
export type Brand = Readonly<{ name: string; location: string; tag: string; monogram: string; primary: string; wash: string; accent: string; seats: readonly number[] }>;
export const demoRestaurants: Readonly<Record<Restaurant, Brand>>;
export function demoTenant(s: string): s is Restaurant;
export function sandboxDays(now: number): string[];
export type BookingInput = { date: string; time: string; party: number };
export type SandboxBooking = Readonly<BookingInput & { id: string; state: 'confirmed' | 'cancelled' }>;
export type SandboxResult<T> = { ok: true; value: T } | { ok: false; error: 'invalid' | 'not-found' | 'no-capacity' | 'key-conflict' | 'test-limit' };
export interface Sandbox {
  availability(restaurant: Restaurant, date: string, party: number): SandboxResult<string[]>;
  reserve(restaurant: Restaurant, input: BookingInput, key: string): SandboxResult<{ reservation: SandboxBooking; replay: boolean }>;
  cancel(restaurant: Restaurant, bookingId: string): SandboxResult<SandboxBooking>;
}
export function createSandbox(options: { clock: () => number; id: () => string }): Sandbox;
