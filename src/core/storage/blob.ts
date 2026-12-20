/** Blobs do fetch nativo podem não oferecer o método de navegador arrayBuffer(). */
export async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') return new Uint8Array(await blob.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(new Uint8Array(reader.result));
      else reject(new Error('Não foi possível ler o arquivo baixado.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler o arquivo baixado.'));
    reader.onabort = () => reject(new Error('Leitura do arquivo interrompida.'));
    reader.readAsArrayBuffer(blob);
  });
}
