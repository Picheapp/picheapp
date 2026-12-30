import type { BookingMode } from './booking';

/** Tipo de perfil: decide qué pregunta la reserva y qué enseña la ficha. */
export type ListingKind = 'mesa' | 'estadia' | 'renta' | 'experiencia' | 'cita' | 'visita' | 'consulta' | 'general';

export type KindProfile = {
  kind: ListingKind;
  /** Botón principal de la ficha. */
  cta: string;
  title: string;
  /** Pregunta de cantidad de personas; null = no se pregunta. */
  guests: string | null;
  defaultGuests: number;
  guestUnit: [string, string];
  unit: [string, string];
  dateQuestion: string;
  noteLabel: string;
  notePlaceholder: string;
  payLabel: string;
  /** El cliente va al local, así que el check-in tiene sentido. */
  checkIn: boolean;
  /** La lista de servicios es un menú, no algo que se escoge al reservar. */
  servicesAreMenu: boolean;
};

const base: Omit<KindProfile, 'kind' | 'cta' | 'title'> = {
  guests: null, defaultGuests: 1, guestUnit: ['persona', 'personas'], unit: ['día', 'días'],
  dateQuestion: '¿Qué día?', noteLabel: '¿Algo que debamos saber?', notePlaceholder: 'Detalles de tu reserva',
  payLabel: 'Pagas directo al negocio.', checkIn: true, servicesAreMenu: false,
};

const KINDS: Record<ListingKind, KindProfile> = {
  mesa: { ...base, kind: 'mesa', cta: 'Reservar mesa', title: 'Reserva tu mesa', guests: '¿Cuántas personas van?', defaultGuests: 2,
    notePlaceholder: 'Ej. es un cumpleaños, necesitamos silla para bebé', servicesAreMenu: true },
  estadia: { ...base, kind: 'estadia', cta: 'Reservar estadía', title: 'Reserva tu estadía', guests: '¿Cuántos huéspedes?', defaultGuests: 2,
    guestUnit: ['huésped', 'huéspedes'], unit: ['noche', 'noches'], dateQuestion: '¿Cuándo llegas y cuándo te vas?',
    notePlaceholder: 'Ej. hora de llegada, si llevas mascota' },
  renta: { ...base, kind: 'renta', cta: 'Reservar fechas', title: 'Reserva tus fechas', dateQuestion: '¿Desde y hasta cuándo?',
    notePlaceholder: 'Ej. hora de recogido, para qué lo necesitas' },
  experiencia: { ...base, kind: 'experiencia', cta: 'Reservar fecha', title: 'Reserva tu fecha', guests: '¿Cuántas personas van?', defaultGuests: 2,
    notePlaceholder: 'Ej. vamos con niños, es una actividad privada' },
  cita: { ...base, kind: 'cita', cta: 'Reservar cita', title: 'Reserva tu cita', notePlaceholder: 'Ej. es mi primera visita' },
  visita: { ...base, kind: 'visita', cta: 'Pedir visita', title: 'Pide una visita', dateQuestion: '¿Qué día te conviene?',
    noteLabel: 'Cuéntanos el trabajo y dónde es', notePlaceholder: 'Ej. gotea el fregadero de la cocina, en Bayamón',
    payLabel: 'Pagas directo al profesional.', checkIn: false },
  consulta: { ...base, kind: 'consulta', cta: 'Agendar consulta', title: 'Agenda una consulta', noteLabel: '¿Qué necesitas?',
    notePlaceholder: 'Cuéntanos un poco para llegar preparados', checkIn: false },
  general: { ...base, kind: 'general', cta: 'Reservar ahora', title: 'Haz tu reserva' },
};

const BY_CATEGORY: Record<string, ListingKind> = {};
const put = (kind: ListingKind, slugs: string) => slugs.split(' ').forEach((s) => { BY_CATEGORY[s] = kind; });
put('mesa', 'restaurantes vida-nocturna');
put('estadia', 'alquileres hospedaje campings');
put('renta', 'botes');
put('experiencia', 'atracciones eventos playas museos canchas tours salones-fiestas familia');
put('cita', 'salud clases barbero masajes estudio-musica entrenador veterinarios psicologos barberias belleza gimnasios opticas laboratorios hospitales mecanico mecanicos celulares dealers');
put('visita', 'electricista electricistas plomero plomeros contratistas jardineria aire-acondicionado limpieza fumigacion energia-solar mudanzas camaras-seguridad cerrajeros techos piscinas nanny cuido-mayores taxis');
put('consulta', 'abogado contable servicios-digitales realtor dj fotografos seguros imprentas catering agencias-viaje');

/** La categoría escoge el perfil y el tipo de reserva lo ajusta. */
export function listingKind(category: string, mode: BookingMode = 'day'): KindProfile {
  const own = Object.prototype.hasOwnProperty.call(BY_CATEGORY, category) ? BY_CATEGORY[category] : 'general';
  if (mode === 'range') return KINDS[own === 'estadia' ? 'estadia' : 'renta'];
  // Un alquiler que se reserva por día u hora no se pide "por noches".
  if (own === 'estadia' || own === 'renta') return KINDS.experiencia;
  if (own === 'general' && mode === 'slot') return KINDS.cita;
  return KINDS[own];
}

export type BookingStep = 'que' | 'cuando' | 'confirmar';

/** Solo salen los pasos que tienen algo que escoger. */
export function bookingSteps(mode: BookingMode, hasChoices: boolean): BookingStep[] {
  if (!hasChoices) return ['cuando', 'confirmar'];
  return mode === 'range' ? ['cuando', 'que', 'confirmar'] : ['que', 'cuando', 'confirmar'];
}
