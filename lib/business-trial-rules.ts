export const BUSINESS_TRIAL_KEY = 'feature_business_trial';
export function businessTrialEnabledValue(value: string | null, failed: boolean) {
  return !failed && (value === null || value === 'on');
}
export function businessTrialEligible({userId,isAdmin,publishedManaged}:{userId:string;isAdmin:boolean;publishedManaged:number}) {
  return Boolean(userId && (isAdmin || (Number.isSafeInteger(publishedManaged) && publishedManaged > 0)));
}
