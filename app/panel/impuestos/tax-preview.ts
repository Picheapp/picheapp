import { notFound,redirect } from 'next/navigation';
import { db } from '@/lib/auth';
import { businessTrialEnabled, isPreviewOrDevelopment } from '@/lib/business-trial';
import { getUser,isAdmin } from '@/lib/supabase/server';

export async function taxPreviewSession(adminOnly:boolean){
 if (!isPreviewOrDevelopment() && !(await businessTrialEnabled())) notFound();
 const path=adminOnly?'/admin/impuestos':'/panel/impuestos';
 const user=await getUser();
 if (!user) redirect(`${adminOnly?'/admin/entrar':'/entrar'}?next=${encodeURIComponent(path)}`);
 const c=db();
 const profile=await c?.from('profiles').select('role,banned').eq('id',user.id).maybeSingle();
 if (profile?.error || profile?.data?.banned) notFound();
 const allowed=isAdmin(user.email)||profile?.data?.role==='admin'||profile?.data?.role==='sysadmin';
 if (adminOnly&&!allowed) notFound();
 return {c,userId:user.id,isAdmin:allowed};
}
