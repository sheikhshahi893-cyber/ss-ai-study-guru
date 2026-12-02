// Universal Web + Capacitor Android Download & Print Helper
// Supports Browser, Mobile Chrome/Safari, iFrame, and Android APK/AAB Native MediaStore & PrintManager

interface SSNativeDownloaderBridge {
  saveFile?: (
    payload: string,
    fileName: string,
    mimeType: string,
    isBase64: boolean
  ) => string;
  printHtmlDocument?: (jobName: string, htmlContent: string) => string;
}

declare global {
  interface Window {
    SSNativeDownloader?: SSNativeDownloaderBridge;
  }
}

export function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeFileName(name: string, fallback = "SS_AI_Study_Guru_File"): string {
  const cleaned = String(name || "")
    .trim()
    .replace(/[^\w.\-() ]+/g, "_")
    .replace(/\s+/g, "_");
  return cleaned || fallback;
}

export function showDownloadNotice(message: string, isError = false): void {
  if (typeof document === "undefined") return;
  const existing = document.getElementById("ss-download-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "ss-download-toast";
  toast.setAttribute("role", "status");
  toast.style.position = "fixed";
  toast.style.bottom = "20px";
  toast.style.left = "50%";
  toast.style.transform = "translateX(-50%)";
  toast.style.zIndex = "99999";
  toast.style.maxWidth = "92vw";
  toast.style.padding = "10px 16px";
  toast.style.borderRadius = "12px";
  toast.style.backgroundColor = isError ? "#991b1b" : "#0f172a";
  toast.style.color = "#ffffff";
  toast.style.border = isError ? "1px solid #f87171" : "1px solid #f59e0b";
  toast.style.boxShadow = "0 12px 30px rgba(15, 23, 42, 0.35)";
  toast.style.fontFamily = "system-ui, -apple-system, sans-serif";
  toast.style.fontSize = "13px";
  toast.style.fontWeight = "600";
  toast.style.textAlign = "center";
  toast.textContent = message;

  document.body.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3400);
}

function getNativeBridge(): SSNativeDownloaderBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = window.SSNativeDownloader;
  if (bridge && typeof bridge.saveFile === "function") {
    return bridge;
  }
  return null;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read file blob"));
      }
    };
    reader.onerror = () => reject(reader.error || new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  const header = parts[0] || "";
  const base64Body = parts[1] || "";
  const mimeMatch = header.match(/data:([^;]+);/i);
  const mimeType = mimeMatch ? mimeMatch[1] : "application/octet-stream";

  const binaryStr = atob(base64Body);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function triggerBrowserBlobDownload(blob: Blob, fileName: string): void {
  const safeName = sanitizeFileName(fileName);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = safeName;
  anchor.rel = "noopener";
  anchor.style.display = "none";

  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    if (anchor.parentNode) {
      anchor.parentNode.removeChild(anchor);
    }
    URL.revokeObjectURL(objectUrl);
  }, 3000);
}

export async function downloadBlobFile(blob: Blob, fileName: string): Promise<boolean> {
  const safeName = sanitizeFileName(fileName);
  const mimeType = blob.type || "application/octet-stream";
  const nativeBridge = getNativeBridge();

  if (nativeBridge?.saveFile) {
    try {
      const dataUrl = await blobToDataUrl(blob);
      const res = nativeBridge.saveFile(dataUrl, safeName, mimeType, true);
      if (res && res.startsWith("OK:")) {
        showDownloadNotice(`Saved to device: ${safeName}`);
        return true;
      }
    } catch (err) {
      console.error("Native blob save error:", err);
    }
  }

  try {
    triggerBrowserBlobDownload(blob, safeName);
    showDownloadNotice(`Download started: ${safeName}`);
    return true;
  } catch (err) {
    console.error("Browser blob download error:", err);
    showDownloadNotice("Could not download file on this browser.", true);
    return false;
  }
}

export async function downloadTextFile(
  textContent: string,
  fileName: string,
  mimeType = "text/plain;charset=utf-8"
): Promise<boolean> {
  const safeName = sanitizeFileName(fileName);
  const nativeBridge = getNativeBridge();

  if (nativeBridge?.saveFile) {
    try {
      const res = nativeBridge.saveFile(textContent, safeName, mimeType, false);
      if (res && res.startsWith("OK:")) {
        showDownloadNotice(`Saved to Downloads: ${safeName}`);
        return true;
      }
    } catch (err) {
      console.error("Native text save error:", err);
    }
  }

  const blob = new Blob([textContent], { type: mimeType });
  return downloadBlobFile(blob, safeName);
}

export async function downloadDataUrlFile(
  dataUrl: string,
  fileName: string
): Promise<boolean> {
  const safeName = sanitizeFileName(fileName);
  const mimeMatch = dataUrl.match(/^data:([^;]+);/i);
  const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
  const nativeBridge = getNativeBridge();

  if (nativeBridge?.saveFile) {
    try {
      const res = nativeBridge.saveFile(dataUrl, safeName, mimeType, true);
      if (res && res.startsWith("OK:")) {
        showDownloadNotice(
          mimeType.startsWith("image/")
            ? `Saved to Gallery: ${safeName}`
            : `Saved to Downloads: ${safeName}`
        );
        return true;
      }
    } catch (err) {
      console.error("Native dataUrl save error:", err);
    }
  }

  try {
    const blob = dataUrlToBlob(dataUrl);
    triggerBrowserBlobDownload(blob, safeName);
    showDownloadNotice(`Downloaded: ${safeName}`);
    return true;
  } catch (err) {
    console.error("Browser dataUrl download error:", err);
    showDownloadNotice("Could not download image.", true);
    return false;
  }
}

export async function downloadImageFromUrl(
  imageUrl: string,
  fileName = `SS_AI_Image_${Date.now()}.png`
): Promise<boolean> {
  if (!imageUrl) return false;
  if (imageUrl.startsWith("data:")) {
    return downloadDataUrlFile(imageUrl, fileName);
  }

  try {
    const response = await fetch(imageUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    return downloadBlobFile(blob, fileName);
  } catch (err) {
    console.error("Remote image download fallback:", err);
    const anchor = document.createElement("a");
    anchor.href = imageUrl;
    anchor.download = sanitizeFileName(fileName);
    anchor.rel = "noopener noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
    }, 1000);
    showDownloadNotice("Downloading image...");
    return true;
  }
}

export function printHtmlDocument(options: {
  title: string;
  bodyHtml: string;
  pageCss?: string;
}): boolean {
  const safeTitle = escapeHtml(options.title || "S.S AI Study Guru Document");
  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      color: #0f172a;
      background: #ffffff;
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 12pt;
      line-height: 1.65;
    }
    ${options.pageCss || ""}
  </style>
</head>
<body>
${options.bodyHtml}
</body>
</html>`;

  const nativeBridge = getNativeBridge();
  if (nativeBridge && typeof nativeBridge.printHtmlDocument === "function") {
    try {
      const res = nativeBridge.printHtmlDocument(options.title || "SS_Document", fullHtml);
      if (res && res.startsWith("OK")) {
        showDownloadNotice("Opening Save as PDF / Print preview...");
        return true;
      }
    } catch (err) {
      console.error("Native Android print error:", err);
    }
  }

  if (typeof document === "undefined") return false;

  const existingFrame = document.getElementById("ss-hidden-print-frame");
  if (existingFrame && existingFrame.parentNode) {
    existingFrame.parentNode.removeChild(existingFrame);
  }

  const iframe = document.createElement("iframe");
  iframe.id = "ss-hidden-print-frame";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const frameDoc = iframe.contentWindow?.document;
  if (!frameDoc || !iframe.contentWindow) {
    window.print();
    return true;
  }

  frameDoc.open();
  frameDoc.write(fullHtml);
  frameDoc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    }
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 3000);
  };

  iframe.onload = () => setTimeout(triggerPrint, 180);
  setTimeout(triggerPrint, 450);
  return true;
}

export function printPlainTextDocument(options: {
  title: string;
  heading?: string;
  subheading?: string;
  bodyText: string;
  footerText?: string;
  stampMargin?: boolean;
}): boolean {
  const pageCss = options.stampMargin
    ? `@page { size: A4; margin: 55mm 20mm 20mm 22mm; }`
    : `@page { size: A4; margin: 20mm; }`;

  const headerHtml =
    options.heading || options.subheading
      ? `<div style="text-align:center;border-bottom:2px solid #1e293b;padding-bottom:10px;margin-bottom:18px;">
          ${
            options.heading
              ? `<div style="font-weight:700;font-size:14pt;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:4px;">${escapeHtml(options.heading)}</div>`
              : ""
          }
          ${
            options.subheading
              ? `<div style="font-weight:700;font-size:12pt;text-decoration:underline;color:#334155;">${escapeHtml(options.subheading)}</div>`
              : ""
          }
        </div>`
      : "";

  const footerHtml = options.footerText
    ? `<div style="margin-top:40px;padding-top:10px;border-top:1px dashed #94a3b8;font-size:10pt;color:#475569;text-align:right;">
        ${escapeHtml(options.footerText)}
      </div>`
    : "";

  const bodyHtml = `${headerHtml}<div style="white-space:pre-wrap;font-size:12pt;line-height:1.75;text-align:left;">${escapeHtml(options.bodyText)}</div>${footerHtml}`;

  return printHtmlDocument({
    title: options.title,
    bodyHtml,
    pageCss,
  });
}
