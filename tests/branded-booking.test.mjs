import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingReturnPath, brandedBookingPath } from '../lib/branded-booking.ts';
test('liga de reserva para una ficha específica sin redirects externos',()=>{
 assert.equal(brandedBookingPath('cafe-menu-123'),'/negocio/cafe-menu-123?vista=reservas');
 assert.equal(bookingReturnPath('x/y','marca'),'/negocio/x%2Fy?vista=reservas');
 assert.equal(bookingReturnPath('x/y','https://example.net'),'/negocio/x%2Fy');
});
