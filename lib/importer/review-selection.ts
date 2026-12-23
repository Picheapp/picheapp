export const REVIEW_BATCH_LIMIT = 200;
export function selectAllPending(visible: readonly {id:string;estado:string}[]): string[] {
  return visible.filter(row => row.estado === 'pendiente').slice(0,REVIEW_BATCH_LIMIT).map(row => row.id);
}
