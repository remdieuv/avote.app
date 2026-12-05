/**
 * Export QR PNG / SVG — réutilisable admin mini-site (Partage) et régie.
 */

/**
 * @param {Blob} blob
 * @param {string} filename
 */
export function downloadBlobFile(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/**
 * @param {string} svgMarkup
 * @param {number} [size]
 * @returns {Promise<Blob>}
 */
export async function svgMarkupToPngBlob(svgMarkup, size = 1024) {
  const svgBlob = new Blob([svgMarkup], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = async () => {
        try {
          if (typeof el.decode === "function") await el.decode();
        } catch {
          // decode optional
        }
        resolve(el);
      };
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = Math.round((img.height / Math.max(img.width, 1)) * size);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponible.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png", 1),
    );
    if (!blob) throw new Error("PNG indisponible.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Télécharge le SVG d’un nœud QR (élément SVG rendu).
 * @param {SVGElement | null | undefined} svgEl
 * @param {string} filename
 */
export function downloadQrSvgFromElement(svgEl, filename) {
  if (!svgEl || typeof svgEl.outerHTML !== "string") return false;
  const markup = svgEl.outerHTML;
  downloadBlobFile(
    new Blob([markup], { type: "image/svg+xml;charset=utf-8" }),
    filename.endsWith(".svg") ? filename : `${filename}.svg`,
  );
  return true;
}

/**
 * Télécharge un PNG depuis un nœud QR SVG.
 * @param {SVGElement | null | undefined} svgEl
 * @param {string} filename
 * @param {number} [size]
 */
export async function downloadQrPngFromElement(svgEl, filename, size = 1024) {
  if (!svgEl || typeof svgEl.outerHTML !== "string") return false;
  const blob = await svgMarkupToPngBlob(svgEl.outerHTML, size);
  downloadBlobFile(
    blob,
    filename.endsWith(".png") ? filename : `${filename}.png`,
  );
  return true;
}
