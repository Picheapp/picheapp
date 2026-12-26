import type { EntryMode } from '@/lib/login-entry';
const shapes: Record<EntryMode,string> = {
 usuario:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 negocio:'M4 9l2-5h12l2 5v2a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0V9Z M5 14v6h14v-6 M10 20v-5h4v5',
 empleado:'M7 7V4h10v3 M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z M8 16h8 M8 12h4',
 agencia:'M4 11v4h4l8 4V7l-8 4H4Z M7 15l2 5h3l-1.5-3.5 M20 8l2-2 M20 13h2 M20 18l2 2',
};
export default function ModeIcon({mode}:{mode:EntryMode}){
 return <span className="pichea-mode-icon" data-icon={mode} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[mode]} /></svg></span>;
}
