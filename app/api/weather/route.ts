import { chooseWeather, stations } from '@/lib/weather-observations';
import { weatherTowns } from '@/lib/weather-towns';

const url = 'https://aviationweather.gov/api/data/metar?ids=' + Object.keys(stations).join(',') + '&format=json';

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('town');
  const town = weatherTowns.find(t => t.id === id);
  if (!town) return Response.json({ error:'Pueblo no válido' }, {status:400});
  try {
    // Shared fixed request: no GPS, user identifiers or query-provided URLs.
    const upstream = await fetch(url, {
      headers:{ 'User-Agent':'PicheaWeather/1.0 (https://picheapp.com)', Accept:'application/json' },
      cache:'force-cache', next:{ revalidate:600 }, signal:AbortSignal.timeout(4500),
    });
    if (!upstream.ok) throw new Error('weather unavailable');
    const reading = chooseWeather(await upstream.json(), town.point);
    if (!reading) return Response.json({ reading:null }, {headers:{'Cache-Control':'public, s-maxage=60'}});
    return Response.json({ reading }, {headers:{'Cache-Control':'public, s-maxage=180'}});
  } catch {
    return Response.json({ reading:null }, {status:503,headers:{'Cache-Control':'public, s-maxage=60'}});
  }
}
