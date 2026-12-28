# Fichas duplicadas — pasos para el dueño

Estas fichas públicas apuntan al mismo lugar. El código ya redirige (308) a la ficha que se queda y junta en lectura lo que falte. Los datos viven en Supabase: corre este SQL en el editor de Supabase **después** de revisar cada fila.

No inventes teléfonos, direcciones ni horarios. El SQL solo copia un campo si la ficha que se queda lo tiene vacío.

## Qué se queda

| Se queda | Se redirige |
|---|---|
| `/negocio/rompeolas` | `/negocio/rompeolasbarandgrill-aguadilla-14a7d6` |
| `/negocio/playa-crashboat` | `/negocio/playa-crashboat-2`, `/negocio/crash-boat` |
| `/negocio/playa-flamenco` | `/negocio/playa-flamenco-culebra` |

## SQL

```sql
-- 1) Copia datos útiles a la ficha que se queda, solo si el campo está vacío.
update public.listings as keep
set
  about = case when coalesce(keep.about, '') = '' or length(keep.about) < 80 then coalesce(nullif(dup.about, ''), keep.about) else keep.about end,
  address = case when coalesce(keep.address, '') in ('', keep.town, 'Aguadilla', 'Culebra') then coalesce(nullif(dup.address, ''), keep.address) else keep.address end,
  phone = coalesce(nullif(keep.phone, ''), dup.phone),
  whatsapp = coalesce(nullif(keep.whatsapp, ''), dup.whatsapp),
  website = coalesce(nullif(keep.website, ''), dup.website),
  hours = coalesce(nullif(keep.hours, ''), dup.hours),
  photo_url = coalesce(nullif(keep.photo_url, ''), dup.photo_url),
  photo_credit = coalesce(nullif(keep.photo_credit, ''), dup.photo_credit),
  gallery = case when keep.gallery is null or keep.gallery = '{}' then dup.gallery else keep.gallery end,
  lat = coalesce(keep.lat, dup.lat),
  lng = coalesce(keep.lng, dup.lng),
  verified = keep.verified or dup.verified
from public.listings as dup
where (keep.id, dup.id) in (
  ('rompeolas', 'rompeolasbarandgrill-aguadilla-14a7d6'),
  ('playa-crashboat', 'playa-crashboat-2'),
  ('playa-crashboat', 'crash-boat'),
  ('playa-flamenco', 'playa-flamenco-culebra')
);

-- 2) Pasa reseñas, fotos y conversaciones a la ficha que se queda, si esas tablas usan listing_id.
update public.reviews set listing_id = 'rompeolas' where listing_id = 'rompeolasbarandgrill-aguadilla-14a7d6';
update public.reviews set listing_id = 'playa-crashboat' where listing_id in ('playa-crashboat-2', 'crash-boat');
update public.reviews set listing_id = 'playa-flamenco' where listing_id = 'playa-flamenco-culebra';

-- 3) Traduce descripciones de playas que están en inglés.
update public.listings set about = 'Crash Boat Beach, o Crashboat Beach (Playa Crash Boat), queda en la costa noroeste de Puerto Rico, en Aguadilla. Está a mitad de camino entre la antigua Base Ramey y Aguadilla, y todavía conserva restos del muelle que se usaba para rescatar tripulaciones de aviones de esa base. Hoy esos restos se usan para pescar y pasar el rato. El muelle se construyó originalmente con la tubería que llevaba combustible de aviación a la Base Ramey. Con el tiempo, las corrientes llenaron de arena la playa y el área del muelle, y ya no se podía atracar un bote. Ahora es un sitio de turismo donde se nada, se toma el sol, se hace surfing y snorkeling.'
where id = 'playa-crashboat';

update public.listings set about = 'Denominada como una de las mejores playas del mundo, definitivamente un lugar que debes tener en tu lista. El balneario cuenta con área de acampar. Playa Flamenco es una playa pública en la isla de Culebra. Se conoce por sus aguas turquesas poco profundas, su arena blanca, sus áreas para nadar y sus sitios de buceo. Se extiende alrededor de una milla en una bahía protegida en forma de herradura. Es un destino popular tanto en Culebra como en el resto de Puerto Rico.'
where id = 'playa-flamenco';

update public.listings set about = 'Playa Jobos es una de las playas de surfing más populares de Puerto Rico. Ofrece algo para todo el mundo, con un ambiente isleño casual, atractivos naturales y una leyenda que sigue viva.'
where id = 'playa-jobos';

update public.listings set about = 'Playita del Condado es un oasis en el corazón del Condado. Queda escondida junto a la esquina este de la avenida Ashford y el puente Dos Hermanos. Es un rincón tropical de aguas cristalinas y arena dorada, con sombra de palmas y almendros. Esta playa pequeña es perfecta para niños y familias.'
where id = 'playita-del-condado';

update public.listings set about = 'Cayo Caracoles es un parcho de mangle frente a La Parguera, en Lajas, Puerto Rico.'
where id = 'cayo-caracoles';

-- 4) Oculta las copias para que no salgan en el directorio. Las URLs viejas siguen redirigiendo.
update public.listings
set status = 'hidden'
where id in (
  'rompeolasbarandgrill-aguadilla-14a7d6',
  'playa-crashboat-2',
  'crash-boat',
  'playa-flamenco-culebra'
);
```

Si `playa-crashboat` no existe y solo está `crash-boat`, cambia el `where id = 'playa-crashboat'` o crea la ficha con ese slug antes de ocultar `crash-boat`.

## Otros posibles duplicados (no se redirigieron)

Revísalos a mano; pueden ser sucursales o fichas distintas:

- `/negocio/castillo-san-felipe-el-morro` y `/negocio/castillo-san-felipe-del-morro`
- `/negocio/reserva-natural-cabezas-de-san-juan` y `/negocio/las-cabezas-de-san-juan`
- `/negocio/supermercados-pueblo` y `/negocio/supermercados-pueblo-sanjuan-c620fa-2a663851a80a`
- Varias fichas `acai-express-san-juan-*` (pueden ser locales distintos)
- `/negocio/787-coffee-rio-piedras-san-juan-z7e2` y `/negocio/787-coffee-san-juan-d5l9`

`casa-de-playa-con-picina-privada` (Arecibo) y `casa-de-playa-con-piscina-privada` (Río Grande) parecen alquileres distintos, no copias.

## Dominio www

En Vercel → proyecto `pichea-app` → Settings → Domains, deja `picheapp.com` como dominio principal y `www.picheapp.com` como redirección. El repo también declara esa redirección en `vercel.json`.
