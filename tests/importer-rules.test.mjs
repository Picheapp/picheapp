import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararDatos, urlOficial, descubrirGoogle, consultaGoogle, clasificarUbicaciones } from '../lib/importer/reglas.ts';

test('Google queda como referencia y nunca entrega datos de negocio persistibles', () => {
  const g = descubrirGoogle({ id: 'abc_123', displayName: { text: 'Ejemplo' }, formattedAddress: 'Privado del proveedor', location: { latitude: 18.4 }, photos: [1] });
  assert.deepEqual(g, { id: 'abc_123', nombre: 'Ejemplo', mapa: 'https://www.google.com/maps/search/?api=1&query=negocio&query_place_id=abc_123' });
});

test('las fotos sin permiso se omiten y los campos exclusivos de Google no se mezclan', () => {
  const n = { nombre: 'Ejemplo', direccion: 'Google', latitud: 18.4, longitud: -66.1, solo_google: ['direccion', 'latitud', 'longitud'], fotos: [
    { url: 'https://negocio.example/foto.webp', fuente: 'sitio_web', puede_guardarse: false },
    { url: 'https://maps.example/foto', fuente: 'google_places', puede_guardarse: true },
    { url: 'https://negocio.example/cedida.webp', fuente: 'negocio', puede_guardarse: true },
  ] };
  const d = prepararDatos(n);
  assert.equal(d.direccion, undefined);
  assert.equal(d.latitud, undefined);
  assert.deepEqual(d.fotos.map(f => f.url), ['https://negocio.example/cedida.webp']);
});

test('solo se aceptan sitios HTTPS públicos sin credenciales', () => {
  assert.equal(urlOficial('https://negocio.example/contacto#arriba')?.href, 'https://negocio.example/contacto');
  for (const url of ['http://negocio.example', 'https://localhost', 'https://maps.google.com', 'https://a:b@negocio.example', 'https://negocio.example:8443', 'https://123.1.1.1']) assert.equal(urlOficial(url), null);
});


test('consulta por especialidad mantiene municipio sin duplicar el término vacío', () => {
  assert.equal(consultaGoogle('Ponce', 'restaurantes', '  brunch \n   vegano '), 'brunch vegano en Ponce, Puerto Rico');
  assert.equal(consultaGoogle('Ponce', 'restaurantes', ''), 'restaurantes en Ponce, Puerto Rico');
});
test('cruce por Place ID no confunde nombres parecidos ni retorna duplicados', () => {
  const a = { id: 'abc', nombre: 'Bistro', mapa: '' };
  const b = { id: 'def', nombre: 'Bistro', mapa: '' };
  assert.deepEqual(clasificarUbicaciones([a, b, a], ['def']), [
    { ...a, ya_en_pichea: false }, { ...b, ya_en_pichea: true },
  ]);
  assert.equal(clasificarUbicaciones([a], null)[0].ya_en_pichea, null);
});
