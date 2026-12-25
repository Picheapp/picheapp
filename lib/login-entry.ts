export type EntryMode='usuario'|'negocio'|'empleado'|'agencia';
export const ENTRY_MODES = {
 usuario:{es:'Usuario',en:'Personal',headline:'Todo Puerto Rico,',finish:'más cerca.',headlineEn:'All of Puerto Rico,',finishEn:'closer.',description:'Descubre qué hacer, guarda tus favoritos y revisa tus reservas.',descriptionEn:'Discover what to do, save your favorites and review your bookings.'},
 negocio:{es:'Dueño de negocio',en:'Business owner',headline:'Tu negocio,',finish:'más visible.',headlineEn:'Your business,',finishEn:'more visible.',description:'Maneja tu ficha, tus reservas y tus promociones.',descriptionEn:'Manage your listing, bookings and promotions.'},
 empleado:{es:'Empleado',en:'Team member',headline:'Tu turno,',finish:'en orden.',headlineEn:'Your shift,',finishEn:'organized.',description:'Accede a los negocios donde tu equipo te dio acceso.',descriptionEn:'Access the businesses your team gave you access to.'},
 agencia:{es:'Agencia de mercadeo',en:'Marketing agency',headline:'Tus clientes,',finish:'en un solo lugar.',headlineEn:'Your clients,',finishEn:'in one place.',description:'Maneja promociones de los negocios que te dieron acceso.',descriptionEn:'Manage promotions for businesses that gave you access.'},
} as const;
export function entryMode(value:unknown):EntryMode|null {
 return typeof value==='string'&&Object.hasOwn(ENTRY_MODES,value)?value as EntryMode:null;
}
export function entryDestination(picked:EntryMode|null, existing?:string|null){
 if(picked) return '/acceso/'+picked;
 // This is only passed into AuthForm, which also checks and normalizes the destination.
 if(typeof existing==='string'&&existing.startsWith('/')&&!existing.startsWith('//')&&!/[\\\u0000-\u001f\u007f]/.test(existing))return existing;
 return '/perfil';
}
export function visibleBusinessIds(mode:EntryMode, owned:readonly string[], team:readonly string[]):string[]{
 return [...new Set(mode==='negocio'?owned:mode==='empleado'?team:mode==='agencia'?[...owned,...team]:[])];
}
