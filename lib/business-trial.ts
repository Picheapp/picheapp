import 'server-only';
import { cache } from 'react';
import { db, getSession, type Session } from '@/lib/auth';
import { manageableIds } from '@/lib/team';
import { BUSINESS_TRIAL_KEY, businessTrialEligible, businessTrialEnabledValue } from './business-trial-rules';

export function isPreviewOrDevelopment() {
  return process.env.VERCEL_ENV === 'preview' || (!process.env.VERCEL_ENV && !process.env.VERCEL && process.env.NODE_ENV === 'development');
}

export const businessTrialEnabled = cache(async () => {
  const c = db();
  if (!c) return process.env.NODE_ENV === 'development' && !process.env.VERCEL;
  const { data, error } = await c.from('settings').select('value').eq('key', BUSINESS_TRIAL_KEY).maybeSingle();
  return businessTrialEnabledValue(data ? data.value : null, Boolean(error));
});

export const businessTrialAccess = cache(async (s?: Session | null) => {
  const session = s === undefined ? await getSession() : s;
  if (!session || session.profile.banned || !(await businessTrialEnabled())) return false;
  if (session.isAdmin) return businessTrialEligible({userId:session.user.id,isAdmin:true,publishedManaged:0});
  const ids = await manageableIds(session);
  if (!ids.length) return false;
  const r = await db()?.from('listings').select('id', {count:'exact',head:true}).in('id',ids).eq('status','approved');
  return Boolean(r && !r.error && businessTrialEligible({userId:session.user.id,isAdmin:false,publishedManaged:r.count ?? 0}));
});
