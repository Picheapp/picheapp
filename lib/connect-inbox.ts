export type Lead = {id:string;name:string;phone:string|null;email:string|null;note:string|null;created_at:string;card:string;card_id:string};
export function selectedLeads(rows:Lead[],card:string,search:string) {
  const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  return rows.filter(r=>(!card||r.card_id===card)&&norm([r.name,r.email,r.phone,r.card].join(' ')).includes(norm(search)));
}
export function exportRows(rows:Lead[]){
  function cell(value:string|null){
    const s=(value||'').replace(/[\r\n\t]+/g,' ');
    return '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s.replace(/"/g,'""')+'"';
  }
  return '\ufeff'+[['Nombre','Teléfono','Email','Tarjeta','Mensaje','Fecha ISO'],...rows.map(x=>[x.name,x.phone,x.email,x.card,x.note,x.created_at])].map(row=>row.map(cell).join(',')).join('\r\n');
}
