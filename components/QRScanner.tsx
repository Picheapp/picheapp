'use client';

import { useEffect, useRef, useState } from 'react';

type DetectedCode = { rawValue?: string };
type Detector = { detect(source: HTMLVideoElement): Promise<DetectedCode[]> };
type DetectorConstructor = new (options?: { formats?: string[] }) => Detector;

function readPicheaCode(value: string) {
  const raw = value.trim();
  const prefixed = raw.match(/^PICHEA:\s*([A-Z0-9]{6,20})$/i);
  if (prefixed) return prefixed[1].toUpperCase();

  try {
    const url = new URL(raw);
    const param = url.searchParams.get('code') || url.searchParams.get('c');
    if (param && /^[A-Z0-9]{6,20}$/i.test(param)) return param.toUpperCase();
    const route = url.pathname.match(/\/(?:boleto|reserva)\/([A-Z0-9]{6,20})(?:\/|$)/i);
    if (route) return route[1].toUpperCase();
  } catch {
    // El QR también puede contener directamente el código.
  }

  return /^[A-Z0-9]{6,20}$/i.test(raw) ? raw.toUpperCase() : null;
}

export default function QRScanner() {
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let timer: number | undefined;
    let stream: MediaStream | null = null;
    let invalidQrShown = false;

    const stopStream = () => {
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    async function startCamera() {
      const DetectorAPI = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
      if (!DetectorAPI) {
        setError('Este navegador no puede leer QR desde la cámara. Escribe el código manualmente.');
        setActive(false);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('No se pudo abrir la cámara. Escribe el código manualmente.');
        setActive(false);
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (stopped) {
          stopStream();
          return;
        }
        const video = videoRef.current;
        if (!video) {
          setError('No se pudo iniciar el escáner. Escribe el código manualmente.');
          setActive(false);
          return;
        }
        video.srcObject = stream;
        await video.play();
        setError('');
        setStatus('Apunta la cámara al QR del boleto o la reserva.');
        const detector = new DetectorAPI({ formats: ['qr_code'] });

        const scan = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(video);
            const decoded = found[0]?.rawValue || '';
            if (decoded) {
              const code = readPicheaCode(decoded);
              if (code) {
                setError('');
                setStatus('QR reconocido. Validando entrada…');
                stopStream();
                stopped = true;
                setActive(false);
                const input = document.getElementById('checkin-code') as HTMLInputElement | null;
                const form = document.getElementById('ticket-checkin-form') as HTMLFormElement | null;
                if (input && form) {
                  input.value = code;
                  form.requestSubmit();
                } else {
                  setError('No encontramos el formulario. Escribe el código manualmente.');
                }
                return;
              }
              if (!invalidQrShown) {
                setError('Ese QR no parece ser un boleto o una reserva de Pichea. Sigue enfocando el QR correcto.');
                invalidQrShown = true;
              }
            }
          } catch {
            // El navegador puede fallar al decodificar un fotograma; se intenta el siguiente.
          }
          if (!stopped) timer = window.setTimeout(scan, 180);
        };
        void scan();
      } catch {
        setError('No se pudo acceder a la cámara. Permite el acceso en el navegador o escribe el código manualmente.');
        setActive(false);
      }
    }

    void startCamera();
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
      stopStream();
    };
  }, [active]);

  function toggle() {
    if (active) {
      setActive(false);
      setStatus('');
      return;
    }
    setError('');
    setStatus('');
    setActive(true);
  }

  return (
    <div className="qr-scan-panel">
      <div className="qr-scan-heading">
        <div>
          <b>Escanear boleto o reserva</b>
          <p>Valida el QR desde la cámara del teléfono; también puedes escribir el código debajo.</p>
        </div>
        <button className="btn-s ghost qr-scan-button" type="button" onClick={toggle}>
          {active ? 'Cerrar cámara' : 'Abrir cámara'}
        </button>
      </div>
      {active && (
        <video ref={videoRef} className="qr-scan-video" playsInline muted autoPlay aria-label="Cámara para escanear un QR" />
      )}
      {(status || error) && (
        <p className={error ? 'qr-scan-message is-error' : 'qr-scan-message'} role="status" aria-live="polite">
          {error || status}
        </p>
      )}
    </div>
  );
}
