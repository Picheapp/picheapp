const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const slots = ['17:00', '18:00', '19:30', '20:30'];
const CAPACITY_LIMIT = 200;
const timeFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Puerto_Rico', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const demoRestaurants = {
    'patio-borincano': { name: 'Patio Borincano', location: 'San Juan · local ficticio', tag: 'Horno y patio', monogram: 'PB', primary: '#192849', wash: '#f6f2ff', accent: '#ded7fa', seats: [2, 4, 6, 8] },
    'brisa-del-muelle': { name: 'Brisa del Muelle', location: 'Ponce · local ficticio', tag: 'Cocina de costa', monogram: 'BM', primary: '#135e65', wash: '#eff8f7', accent: '#d6eee9', seats: [2, 4, 4, 6] },
};
export const demoTenant = (s) => Object.prototype.hasOwnProperty.call(demoRestaurants, s);
const pass = (value) => ({ ok: true, value });
const fail = (error) => ({ ok: false, error });
function localTime(now) {
    const parts = Object.fromEntries(timeFormat.formatToParts(now).map(({ type, value }) => [type, value]));
    return { today: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
export function sandboxDays(now) {
    const today = localTime(now).today;
    const start = Date.parse(today + 'T00:00:00Z');
    return Array.from({ length: 7 }, (_, i) => new Date(start + i * 86400000).toISOString().slice(0, 10));
}
export function createSandbox({ clock, id }) {
    const records = new Map();
    const requests = new Map();
    const inputOk = (date, party, now) => isoDay.test(date) && sandboxDays(now).includes(date) && Number.isInteger(party) && party >= 1 && party <= 8;
    const past = (date, time, now) => {
        const local = localTime(now);
        return date < local.today || date === local.today && time <= local.time;
    };
    function freeTable(restaurant, date, time, party) {
        const occupied = new Set();
        for (const r of records.values()) {
            if (r.restaurant === restaurant && r.booking.date === date && r.booking.time === time && r.booking.state === 'confirmed')
                occupied.add(r.table);
        }
        return demoRestaurants[restaurant].seats.findIndex((seats, i) => seats >= party && !occupied.has(i));
    }
    return {
        availability(restaurant, date, party) {
            const now = clock();
            if (!demoTenant(restaurant) || !inputOk(date, party, now))
                return fail('invalid');
            return pass(slots.filter(time => !past(date, time, now) && freeTable(restaurant, date, time, party) >= 0));
        },
        reserve(restaurant, input, key) {
            if (!demoTenant(restaurant) || !/^[a-zA-Z0-9_-]{8,120}$/.test(key) || !slots.some(t => t === input.time))
                return fail('invalid');
            const index = restaurant + ':' + key;
            const signature = JSON.stringify([input.date, input.time, input.party]);
            const previous = requests.get(index);
            if (previous)
                return previous.signature === signature ? pass({ reservation: previous.original, replay: true }) : fail('key-conflict');
            const now = clock();
            if (!inputOk(input.date, input.party, now) || past(input.date, input.time, now))
                return fail('invalid');
            if (records.size >= CAPACITY_LIMIT)
                return fail('test-limit');
            // Allocation and insert are synchronous: there is no yield between the check and commit.
            // This guarantee applies ONLY to one sandbox process, not a multi-instance service.
            const table = freeTable(restaurant, input.date, input.time, input.party);
            if (table < 0)
                return fail('no-capacity');
            const booking = Object.freeze({ id: 'test-' + id(), ...input, state: 'confirmed' });
            records.set(booking.id, { restaurant, table, booking });
            requests.set(index, { signature, original: booking });
            return pass({ reservation: booking, replay: false });
        },
        cancel(restaurant, bookingId) {
            const prev = records.get(bookingId);
            if (!prev || prev.restaurant !== restaurant)
                return fail('not-found');
            if (prev.booking.state !== 'cancelled')
                prev.booking = Object.freeze({ ...prev.booking, state: 'cancelled' });
            return pass(prev.booking);
        },
    };
}
