/**
 * Export QR PNG / SVG — réutilisable admin mini-site (Partage) et régie.
 *
 * Causes connues (Lot 3 bis) :
 * - outerHTML React sans xmlns → Image() échoue (PNG) et le navigateur affiche du XML (SVG).
 * - SVG sans dimensions explicites → rendu / rasterisation incorrecte.
 */

export const QR_PRINT_PNG_SIZE = 2048;

/**
 * @param {Blob} blob
 * @param {string} filename
 */
export function downloadBlobFile(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(href), 1500);
}

/**
 * Normalise un markup SVG QR pour export navigateur / impression.
 * @param {string} svgMarkup
 * @returns {string}
 */
export function normalizeQrSvgMarkup(svgMarkup) {
  let markup = String(svgMarkup || "").trim();
  if (!markup) return "";

  if (!/^<svg\b/i.test(markup)) {
    throw new Error("Markup SVG QR invalide.");
  }

  if (!/\sxmlns\s*=/.test(markup)) {
    markup = markup.replace(
      /^<svg\b/i,
      '<svg xmlns="http://www.w3.org/2000/svg"',
    );
  }

  // Dimensions d’affichage explicites (impression / Image()).
  if (!/\swidth\s*=/.test(markup)) {
    markup = markup.replace(/^<svg\b([^>]*)>/i, '<svg$1 width="1024">');
  }
  if (!/\sheight\s*=/.test(markup)) {
    markup = markup.replace(/^<svg\b([^>]*)>/i, '<svg$1 height="1024">');
  }
  if (!/\sviewBox\s*=/.test(markup)) {
    const wMatch = markup.match(/\swidth=["']?(\d+)/i);
    const hMatch = markup.match(/\sheight=["']?(\d+)/i);
    const w = wMatch ? wMatch[1] : "1024";
    const h = hMatch ? hMatch[1] : w;
    markup = markup.replace(
      /^<svg\b([^>]*)>/i,
      `<svg$1 viewBox="0 0 ${w} ${h}"`,
    );
  }

  // Fond blanc pour supports imprimés.
  if (!/<rect[^>]*fill=["']#fff/i.test(markup)) {
    markup = markup.replace(
      /(<svg\b[^>]*>)/i,
      '$1<rect width="100%" height="100%" fill="#ffffff"/>',
    );
  }

  return markup;
}

/**
 * @param {SVGElement | null | undefined} svgEl
 * @returns {string}
 */
export function serializeQrSvgElement(svgEl) {
  if (!svgEl || typeof svgEl.outerHTML !== "string") {
    throw new Error("QR SVG introuvable.");
  }
  return normalizeQrSvgMarkup(svgEl.outerHTML);
}

/**
 * @param {string} svgMarkup
 * @param {number} [size]
 * @returns {Promise<Blob>}
 */
export async function svgMarkupToPngBlob(svgMarkup, size = QR_PRINT_PNG_SIZE) {
  const normalized = normalizeQrSvgMarkup(svgMarkup);
  if (!normalized) throw new Error("SVG QR vide.");

  const svgBlob = new Blob([normalized], {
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
      el.onerror = () =>
        reject(new Error("Impossible de rasteriser le QR (SVG)."));
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    const outSize = Math.max(256, Math.floor(Number(size) || QR_PRINT_PNG_SIZE));
    canvas.width = outSize;
    canvas.height = outSize;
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
  const markup = serializeQrSvgElement(svgEl);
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
export async function downloadQrPngFromElement(
  svgEl,
  filename,
  size = QR_PRINT_PNG_SIZE,
) {
  const markup = serializeQrSvgElement(svgEl);
  const blob = await svgMarkupToPngBlob(markup, size);
  downloadBlobFile(
    blob,
    filename.endsWith(".png") ? filename : `${filename}.png`,
  );
  return true;
}
