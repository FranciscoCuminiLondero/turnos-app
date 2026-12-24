// Portada del negocio: vista previa inmediata y achicado en el navegador
// antes de subir (máx. 1600 px de ancho, JPEG), así una foto de celular de
// 8 MB llega como ~300 KB y entra en el límite de Vercel. Si algo falla,
// se sube el archivo original y el servidor valida tamaño y tipo.

const ANCHO_MAX = 1600;

export function iniciarPortada() {
  const input = document.querySelector<HTMLInputElement>('input[name="portada"]');
  const preview = document.querySelector<HTMLImageElement>('[data-portada-preview]');
  const vacio = document.querySelector<HTMLElement>('[data-portada-vacia]');
  if (!input) return;

  input.addEventListener('change', async () => {
    const original = input.files?.[0];
    if (!original) return;

    if (preview) {
      preview.src = URL.createObjectURL(original);
      preview.classList.remove('hidden');
      vacio?.classList.add('hidden');
    }

    try {
      const bitmap = await createImageBitmap(original);
      const escala = Math.min(1, ANCHO_MAX / bitmap.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * escala);
      canvas.height = Math.round(bitmap.height * escala);
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
      if (!blob || blob.size >= original.size) return;
      const achicado = new File([blob], original.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
      const dt = new DataTransfer();
      dt.items.add(achicado);
      input.files = dt.files;
    } catch {
      /* se sube el original */
    }
  });
}
