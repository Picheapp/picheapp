const clamp = (v: number) => Math.min(1, Math.max(-1, v));
const delta = (v: number, period: number) => v - Math.round(v / period) * period;

export function attachTilt(frame: HTMLElement, sensor: boolean) {
  let base: { beta: number; gamma: number; angle: number } | undefined;
  let pointer = false, raf = 0, x = 0, y = 0;
  const paint = () => {
    raf = 0;
    const s = frame.style;
    s.setProperty('--rx', (-4 * y).toFixed(2) + 'deg');
    s.setProperty('--ry', (6 * x).toFixed(2) + 'deg');
    s.setProperty('--hx', (50 + 44 * x).toFixed(1) + '%');
    s.setProperty('--hy', (40 + 38 * y).toFixed(1) + '%');
    s.setProperty('--foil', (50 - 38 * x - 12 * y).toFixed(1) + '%');
  };
  const set = (a: number, b: number) => {
    x = clamp(a); y = clamp(b);
    if (!raf) raf = requestAnimationFrame(paint);
  };
  const move = (event: PointerEvent) => {
    if (!event.isPrimary || (event.target as Element).closest('button')) return;
    const box = frame.getBoundingClientRect();
    if (!box.width || !box.height) return;
    pointer = true;
    set(2 * (event.clientX - box.left) / box.width - 1, 2 * (event.clientY - box.top) / box.height - 1);
  };
  const reset = () => {
    pointer = false;
    base = undefined;
    set(0, 0);
  };
  const orient = ({ beta, gamma }: DeviceOrientationEvent) => {
    if (pointer || beta == null || gamma == null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return;
    // Calibra en la posición de lectura y al rotar entre vertical y horizontal.
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
    if (!base || base.angle !== angle) base = { beta, gamma, angle };
    const a = angle * Math.PI / 180;
    const dx = delta(gamma - base.gamma, 180) / 20;
    const dy = delta(beta - base.beta, 360) / 20;
    set(dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a));
  };
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  frame.addEventListener('pointerdown', move, options);
  frame.addEventListener('pointermove', move, options);
  for (const event of ['pointerleave', 'pointerup', 'pointercancel']) frame.addEventListener(event, reset, options);

  // No leer sensores en una vista previa oculta o fuera de pantalla.
  const listen = (visible: boolean) => {
    window.removeEventListener('deviceorientation', orient);
    reset();
    if (visible && !document.hidden) window.addEventListener('deviceorientation', orient, options);
  };
  let observer: IntersectionObserver | undefined;
  if (sensor) {
    let visible = true;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entry]) => listen(visible = entry.isIntersecting));
      observer.observe(frame);
    } else listen(true);
    document.addEventListener('visibilitychange', () => listen(visible), options);
  }
  return () => {
    controller.abort();
    observer?.disconnect();
    cancelAnimationFrame(raf);
    for (const key of ['--rx', '--ry', '--hx', '--hy', '--foil']) frame.style.removeProperty(key);
  };
}
