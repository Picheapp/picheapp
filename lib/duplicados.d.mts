export type Ficha = { id: string; name: string; town: string; address: string; about: string | null; phone: string | null; whatsapp: string | null; website: string | null; hours: string | null; lat: number | null; lng: number | null; photo_url: string | null; photo_credit: string | null; verified: boolean; claimed: boolean; owner_id: string | null; plan: string | null; google_place_id: string | null; created_at: string };
export type Par = { conservar: Ficha; repetida: Ficha; tipo: 'segura' | 'posible' };
export function buscarDuplicados(fichas: Ficha[]): Par[];
export function datosQueFaltan(conservar: Ficha, repetida: Ficha): Record<string, unknown>;
export function protegida(l: Ficha): boolean;
