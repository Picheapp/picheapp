'use client';
import { createContext,useContext,useEffect,useState,type ReactNode } from 'react';
import { translate } from '@/lib/i18n';
type Locale='es'|'en';
const Context=createContext<{locale:Locale;setLocale:(l:Locale)=>void}>({locale:'es',setLocale:()=>{}});
export const useLocale=()=>useContext(Context);
export function LocaleProvider({children}:{children:ReactNode}){
 const [locale,set]=useState<Locale>('es');
 useEffect(()=>{try{set(localStorage.getItem('pichea:locale')==='en'?'en':'es')}catch{}},[]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 const setLocale=(l:Locale)=>{set(l);try{localStorage.setItem('pichea:locale',l)}catch{}};
 return <Context.Provider value={{locale,setLocale}}>{children}</Context.Provider>;
}
export function T({es,en}:{es:string;en:string}){return <>{useLocale().locale==='en'?en:es}</>;}
export function Tx({text}:{text:string}){return <>{translate(text,useLocale().locale)}</>;}
export function LanguageToggle({className=''}:{className?:string}){
 const {locale,setLocale}=useLocale();
 return <div className={'language-toggle '+className} role="group" aria-label={locale==='es'?'Idioma':'Language'}>{(['es','en'] as const).map(l=><button key={l} type="button" aria-pressed={locale===l} onClick={()=>setLocale(l)} aria-label={l==='es'?(locale==='es'?'Español, idioma actual':'Cambiar a español'):(locale==='en'?'English, current language':'Switch to English')}>{l.toUpperCase()}</button>)}</div>;
}
export function LocaleField(){return <input type="hidden" name="locale" value={useLocale().locale}/>;}
export function LocalDate({value,month=false}:{value:string;month?:boolean}){const {locale}=useLocale();const d=new Date(value.length===7?value+'-01T12:00:00-04:00':value.length===10?value+'T12:00:00-04:00':value);return <>{Number.isFinite(d.getTime())?new Intl.DateTimeFormat(locale==='es'?'es-PR':'en-US',{timeZone:'America/Puerto_Rico',month:'long',...(month?{year:'numeric'}:{day:'numeric',...(value.length>10?{hour:'numeric',minute:'2-digit'}:{})})}).format(d):value}</>;}
