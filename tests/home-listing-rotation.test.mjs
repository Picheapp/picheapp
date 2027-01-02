import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { homePhotoListings, rotateHomeListings, homeRecommendationPriority } from '../lib/home-listing-rotation.ts';
const item=(id,photo_url=`https://photos.example.org/${id}.jpg`,extra={})=>({id,name:id,town:'Bayamón',category:'restaurantes',photo_url,...extra});
const ids=items=>items.map(x=>x.id);
test('only valid photo-bearing approved listings, deduplicated by identity and name/town',()=>{
 const valid=item('a');
 assert.deepEqual(ids(homePhotoListings([valid,item('b',null),item('c','  '),item('d','https://photos.example.org/placeholder.jpg'),item('e',undefined,{status:'pending'}),item('a'),item('f',undefined,{name:'A'}),item('g',undefined,{name:'A',town:'Ponce'})])),['a','g']);
});
test('rotates the entire candidate pool before slicing, without repeating or changing its source',()=>{
 const items=Array.from({length:30},(_,i)=>item(String(i))); const original=ids(items);
 const a=rotateHomeListings(items,12,()=>0),b=rotateHomeListings(items,12,()=>0.999999);
 assert.notDeepEqual(ids(a),ids(b)); assert.equal(new Set(ids(a)).size,12); assert.deepEqual(ids(items),original);
 assert.ok(ids(rotateHomeListings(items,12,()=>0.5)).some(id=>Number(id)>=12));
});
test('paid recommendations remain first, then featured, then other pictured listings',()=>{
 const items=[item('free'),item('pro',undefined,{plan:'pro'}),item('featured',undefined,{featured:true}),item('premium',undefined,{plan:'premium'}),item('free2')];
 const ordered=rotateHomeListings(items,5,()=>0.4,homeRecommendationPriority);
 assert.deepEqual(ordered.map(homeRecommendationPriority),[0,0,1,2,2]);
});
test('home includes the complete photo pool and category rows use the rotating slider; Explore remains unchanged',()=>{
 const home=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
 assert.match(home,/getListings\(\{\s*complete:\s*true,\s*photoOnly:\s*true\s*\}\)/);
 assert.match(home,/<HomeListingSlider[^>]+items=\{items\}/);
 const near=readFileSync(new URL('../components/NearYou.tsx',import.meta.url),'utf8');
 assert.match(near,/<HomeListingSlider[^>]+items=\{list\}/);
});
test('filters a photo used by different business names, but permits branches of the same brand',()=>{
 const shared='https://photos.example.org/shared.jpg';
 assert.deepEqual(ids(homePhotoListings([item('a',shared),item('b',shared),item('c')])),['c']);
 assert.deepEqual(ids(homePhotoListings([item('a',shared,{name:'Brand One',town:'Bayamón'}),item('b',shared,{name:'Brand One',town:'Ponce'})])),['a','b']);
});
