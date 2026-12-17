import { db } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request:Request) {
  const env = process.env;
  if (env.PICHEA_STAGE === 'beta' && env.ALERTS_ENABLED !== 'true') return new Response(null,{status:401});
  if (!env.CRON_SECRET || request.headers.get('authorization') !== 'Bearer '+env.CRON_SECRET) return new Response(null,{status:401});
  const c = db();
  if (!c) return new Response(null,{status:503});
  const {data:jobs,error} = await c.from('alert_queue').select('id,channel,notification_id,created_at')
    .eq('state','pending').order('created_at').limit(10);
  if (error) return new Response(null,{status:503});
  let sent=0;
  for (const job of jobs || []) {
    const {data:locked} = await c.from('alert_queue').update({state:'sending'}).eq('id',job.id).eq('state','pending').select('id').maybeSingle();
    if (!locked) continue;
    let state = 'skipped';
    try {
      const {data:n} = await c.from('notifications').select('user_id,read,href').eq('id',job.notification_id).maybeSingle();
      if (!n || n.read) continue;
      const {data:p} = await c.from('alert_preferences').select('*').eq('user_id',n.user_id).maybeSingle();
      if (!p || Date.parse(p.updated_at)>Date.parse(job.created_at)) continue;
      const {data:{user}} = await c.auth.admin.getUserById(n.user_id);
      if (!user) continue;
      const topic = /reservas/.test(n.href || '') ? 'reservas' : /pagos/.test(n.href || '') ? 'pagos' : 'tu cuenta';
      const text = 'Pichea: hay novedades sobre '+topic+'. https://picheapp.com/perfil?tab=notificaciones';
      let response:Response;
      if (job.channel==='email' && p.email && p.email===user.email && user.email_confirmed_at && env.RESEND_API_KEY && env.PICHEA_FROM) {
        response = await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(4000),
          headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':job.id},
          body:JSON.stringify({from:env.PICHEA_FROM,to:[p.email],subject:'Aviso de Pichea',text})});
      } else if (job.channel==='sms' && p.sms && user.phone_confirmed_at && user.phone===p.sms && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM) {
        response = await fetch('https://api.twilio.com/2010-04-01/Accounts/'+env.TWILIO_ACCOUNT_SID+'/Messages.json',{
          method:'POST',signal:AbortSignal.timeout(4000),headers:{Authorization:'Basic '+Buffer.from(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN).toString('base64')},
          body:new URLSearchParams({From:env.TWILIO_FROM,To:'+'+p.sms.replace(/\D/g,''),Body:text+' STOP para cancelar.'})});
      } else continue;
      state = response.ok ? 'sent' : 'failed';
      if (response.ok) sent++;
    } catch {state='failed';}
    finally {await c.from('alert_queue').update({state}).eq('id',job.id);}
  }
  return Response.json({sent});
}
