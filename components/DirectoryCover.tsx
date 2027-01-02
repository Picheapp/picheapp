'use client';
import { useState } from 'react';
import CatIcon from './CatIcon';
import { categories } from '@/lib/data';

const tones = [['#082451','#2864cf'],['#221956','#7950cf'],['#092f4b','#047da0'],['#381744','#bc346b'],['#12254f','#4951bd']];
export default function DirectoryCover({name,category,type,photo,compact=false,hero=false,onPhotoError}:{name:string;category:string;type:string;photo?:string|null;compact?:boolean;hero?:boolean;onPhotoError?:()=>void}) {
  const [failed,setFailed]=useState('');
  if(photo && photo!==failed) return <img src={photo} className="cover" alt={hero?name:''} loading={hero?'eager':'lazy'} onError={()=>{setFailed(photo);onPhotoError?.();}} />;
  if(onPhotoError) return null;
  const cat=categories.find(c=>c.slug===category);
  const seed=Array.from(name+category).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0);
  const [a,b]=tones[seed%tones.length];
  const letters=name.split(/\s+/).filter(w=>/^[A-Za-zÁÉÍÓÚÑÜ0-9]/i.test(w)).slice(0,2).map(w=>w[0]).join('').toUpperCase();
  return <span role="img" aria-label={'Portada ilustrativa de '+(type||category)} style={{display:'flex',position:'relative',width:'100%',height:'100%',overflow:'hidden',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:8,color:'white',background:'radial-gradient(circle at 80% 5%,#ffffff24,transparent 48%),linear-gradient(125deg,'+a+','+b+')'}}>
    <span style={{position:'absolute',right:'-6%',bottom:'-16%',opacity:.13,transform:'rotate(-14deg)',pointerEvents:'none'}}><CatIcon name={cat?.icon||'grid'} size={compact?52:hero?230:138}/></span>
    <span style={{display:'flex',alignItems:'center',gap:12,fontSize:compact?19:hero?50:34,fontWeight:800,letterSpacing:'-.04em',lineHeight:1,color:'#fff'}}>
      {(!compact||!letters)&&<CatIcon name={cat?.icon||'grid'} size={hero?44:26}/>}{letters}
    </span>
    {!compact&&<span style={{maxWidth:'84%',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',fontSize:hero?15:12,fontWeight:600,color:'#fff'}}>{type||category}</span>}
  </span>;
}
