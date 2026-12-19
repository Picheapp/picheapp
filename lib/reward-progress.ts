export const POINTS_PER_VISIT_CREDIT = 100;
export function displayRewardPoints(credits:number):number{
 return Number.isSafeInteger(credits)&&credits>0&&credits<=Number.MAX_SAFE_INTEGER/POINTS_PER_VISIT_CREDIT ? credits*POINTS_PER_VISIT_CREDIT : 0;
}
export function pointsToCredits(input:unknown):number|null{
 if(typeof input!=='string'||!/^[1-9]\d{2,4}$/.test(input))return null;
 const value=Number(input), credits=value/POINTS_PER_VISIT_CREDIT;
 return Number.isInteger(credits)&&credits>=1&&credits<=100 ? credits:null;
}
type Progress={visits:number;used:number};
const badges = [
 {id:'first-visit',kind:'visits',goal:1,es:'Primera visita',en:'First visit',detail:'Visita un negocio con check-in verificado.',detailEn:'Visit a business with verified check-in.'},
 {id:'explorer',kind:'visits',goal:5,es:'Explorador local',en:'Local explorer',detail:'Completa cinco visitas verificadas.',detailEn:'Complete five verified visits.'},
 {id:'regular',kind:'visits',goal:10,es:'De la casa',en:'A local regular',detail:'Completa diez visitas verificadas.',detailEn:'Complete ten verified visits.'},
 {id:'first-redemption',kind:'used',goal:1,es:'Primer premio',en:'First reward',detail:'Usa tu primer canje en un negocio.',detailEn:'Use your first reward at a business.'},
 {id:'reward-pro',kind:'used',goal:3,es:'Cazapremios',en:'Reward pro',detail:'Usa tres canjes en negocios.',detailEn:'Use three rewards at businesses.'},
] as const;
export function rewardBadges(progress:Progress){
 return badges.map(b=>{const raw=progress[b.kind];const current=Number.isSafeInteger(raw)&&raw>=0?Math.min(raw,b.goal):0;return {...b,current,achieved:current>=b.goal};});
}
export function rewardMilestone(progress:Progress){
 return rewardBadges(progress).find(b=>!b.achieved&&b.kind==='visits')??rewardBadges(progress).find(b=>!b.achieved)??null;
}
