import { addReviewMedia, removeReviewMedia } from '@/app/actions/community';
import styles from './community.module.css';
type Media={id:string;mime_type:string;state:string;url?:string};
export function DisplayReviewMedia({media}:{media:Media}) {
  if(!media.url)return null;
  return media.mime_type==='video/mp4' ? <video className={styles.media} src={media.url} controls preload="metadata" playsInline/> : <img className={styles.media} src={media.url} alt="Foto compartida por el cliente" loading="lazy"/>;
}
export default function ReviewMedia({id,media,own}:{id:string;media?:Media;own:boolean}) {
  return <>
    {media?.state==='approved'&&<DisplayReviewMedia media={media}/>}
    {own&&<div className={styles.mediaOwner}>
      {media ? <><span className="sub">{media.state==='pending'?'Adjunto pendiente de moderación':media.state==='hidden'?'Adjunto oculto':'Adjunto publicado'}</span>
        <form action={removeReviewMedia}><input type="hidden" name="listing_id" value={id}/><button className={styles.vote} type="submit">Eliminar adjunto</button></form></> :
        <details><summary className={styles.secondary}>Añadir foto o video a mi reseña</summary><form className={styles.form} action={addReviewMedia}><input type="hidden" name="listing_id" value={id}/><label htmlFor="review-media">JPG, PNG, WebP o MP4 (máximo 3 MB)</label><input id="review-media" type="file" name="media" required accept="image/jpeg,image/png,image/webp,video/mp4"/>
          <label className="row gap-8"><input type="checkbox" name="consent" value="yes" required style={{width:'auto',minHeight:0}}/> Confirmo que puedo compartir este archivo y no incluye información personal de otras personas.</label>
          <p>El equipo de Pichea lo revisará antes de que sea público.</p><button className={styles.primary} type="submit">Enviar a revisión</button></form></details>}
    </div>}
  </>;
}
