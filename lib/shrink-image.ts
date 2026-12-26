// Achica la imagen en el teléfono hasta que pese menos que el límite del servidor.
export async function shrink(file: File, max: number, limit: number, type: 'image/png' | 'image/jpeg') {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (let side = max; side >= 120; side = Math.round(side * .75)) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, type, .85));
      if (blob && blob.size <= limit) return { canvas, blob };
    }
    throw new Error('too large');
  } finally { URL.revokeObjectURL(url); }
}
