/** Traducciones al español de Puerto Rico de descripciones de playas que estaban en inglés. */
export const BEACH_COPY_ES: Record<string, string> = {
  'playa-crashboat':
    'Crash Boat Beach, o Crashboat Beach (Playa Crash Boat), queda en la costa noroeste de Puerto Rico, en Aguadilla. Está a mitad de camino entre la antigua Base Ramey y Aguadilla, y todavía conserva restos del muelle que se usaba para rescatar tripulaciones de aviones de esa base. Hoy esos restos se usan para pescar y pasar el rato. El muelle se construyó originalmente con la tubería que llevaba combustible de aviación a la Base Ramey. Con el tiempo, las corrientes llenaron de arena la playa y el área del muelle, y ya no se podía atracar un bote. Ahora es un sitio de turismo donde se nada, se toma el sol, se hace surfing y snorkeling.',
  'playa-crashboat-2':
    'Crash Boat Beach queda a mitad de camino entre la antigua Base Ramey y Aguadilla, y todavía conserva restos del muelle que se usaba para rescatar tripulaciones de aviones de esa base. Hoy esos restos se usan para pescar y pasar el rato. El muelle se construyó originalmente con la tubería que llevaba combustible de aviación a la Base Ramey. Con el tiempo, las corrientes llenaron de arena la playa y el área del muelle, y ya no se podía atracar un bote. Ahora es un sitio de turismo donde se nada, se toma el sol, se hace surfing y snorkeling.',
  'crash-boat': 'Playa de aguas cristalinas famosa por su muelle.',
  'playa-flamenco':
    'Playa de arena blanca en Culebra, considerada de las mejores del mundo. El balneario cuenta con área de acampar. Se conoce por sus aguas turquesas poco profundas, sus áreas para nadar y sus sitios de buceo, en una bahía protegida en forma de herradura.',
  'playa-flamenco-culebra':
    'Denominada como una de las mejores playas del mundo, definitivamente un lugar que debes tener en tu lista. El balneario cuenta con área de acampar. Playa Flamenco es una playa pública en la isla de Culebra. Se conoce por sus aguas turquesas poco profundas, su arena blanca, sus áreas para nadar y sus sitios de buceo. Se extiende alrededor de una milla en una bahía protegida en forma de herradura. Es un destino popular tanto en Culebra como en el resto de Puerto Rico.',
  'playa-jobos':
    'Playa Jobos es una de las playas de surfing más populares de Puerto Rico. Ofrece algo para todo el mundo, con un ambiente isleño casual, atractivos naturales y una leyenda que sigue viva.',
  'playita-del-condado':
    'Playita del Condado es un oasis en el corazón del Condado. Queda escondida junto a la esquina este de la avenida Ashford y el puente Dos Hermanos. Es un rincón tropical de aguas cristalinas y arena dorada, con sombra de palmas y almendros. Esta playa pequeña es perfecta para niños y familias.',
  'cayo-caracoles': 'Cayo Caracoles es un parcho de mangle frente a La Parguera, en Lajas, Puerto Rico.',
};

const ENGLISH_HINT = /\b(the|and|beach|with|from|this|is a|is one)\b/i;

export function spanishListingAbout(id: string, about: string | null | undefined, category?: string) {
  const mapped = BEACH_COPY_ES[id] || BEACH_COPY_ES[id.replace(/-2$/, '')];
  if (mapped) return mapped;
  if (category === 'playas' && about && ENGLISH_HINT.test(about) && !/[áéíóúñ¿¡]/i.test(about)) {
    return about;
  }
  return about || '';
}
