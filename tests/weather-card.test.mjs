import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const component=read('components/HomeWeather.tsx');
const styles=read('components/home-weather.css');
const home=read('app/page.tsx');
test('weather lives once in the side column, below recommendations and before offers',()=>{
  const aside=read('components/HomeAside.tsx');
  assert.ok(home.indexOf('<NearYou picks={picks} />')<home.indexOf('<HomeAside '));
  assert.ok(home.indexOf('<HomeAside ')<home.indexOf('<HomeNearbyOffers '));
  assert.equal(aside.match(/<HomeWeather \/>/g)?.length,1);
});
test('shows a Puerto Rico observation and municipality selector without regional breakdown',()=>{
  assert.match(component,/useState\(ISLAND_WEATHER_ID\)/);
  assert.match(component,/<option value=\{ISLAND_WEATHER_ID\}>Puerto Rico<\/option>/);
  assert.match(component,/weatherTowns\.map\(t=>/);
  assert.match(component,/range\(summary\.low,summary\.high\)/);
  assert.doesNotMatch(component,/summary\.regions|home-weather-region|<details|locating|navigator\.geolocation/);
  assert.match(component,/Sin datos recientes/);
  assert.match(component,/Rango observado/);
});
test('weather uses a responsive accessible selector and maintains contrast in dark mode',()=>{
  assert.match(styles,/min-height:44px; font-size:16px/);
  assert.match(styles,/html\.dark \.home-weather/);
  assert.match(styles,/@media\(max-width:360px\)/);
  assert.match(styles,/\.home-weather \{ flex-wrap:wrap; \}/);
});
