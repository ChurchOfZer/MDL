import { BASE, api } from './api.js';

const PIECE = 8 * 1024 * 1024;

export const backupUrl = (id) => `${BASE}api/admin/backups/${id}/download`;

/** Lets the browser download straight to disk: a full backup is too big to hold in the page. */
export function startDownload(id) {
  const a = document.createElement('a');
  a.href = backupUrl(id);
  a.download = `${id}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function fmtSize(bytes) {
  const units = ['octets', 'Ko', 'Mo', 'Go'];
  let n = bytes;
  let u = 0;
  while (n >= 1000 && u < units.length - 1) { n /= 1000; u += 1; }
  return `${n >= 10 || u === 0 ? Math.round(n) : n.toFixed(1).replace('.', ',')} ${units[u]}`;
}

/**
 * Sends an archive piece by piece. The server answers with what it has, so a piece that got lost is sent again.
 * `onProgress` gets a number from 0 to 1; `signal` stops the sending.
 */
export async function uploadBackup(file, { onProgress, signal }) {
  const upload = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  let offset = 0;
  let failures = 0;
  for (;;) {
    if (signal.aborted) return null;
    const form = new FormData();
    form.append('upload', upload);
    form.append('offset', offset);
    form.append('total', file.size);
    form.append('piece', file.slice(offset, offset + PIECE), 'piece');
    try {
      const r = await api('/admin/backups/upload', { method: 'POST', form });
      if (r.backup) return r.backup;
      offset = r.received;
      failures = 0;
      onProgress(offset / file.size);
    } catch (e) {
      // Refused by the server (not a backup, signed out…): trying again would not help. A cut connection may come back.
      failures += 1;
      if ((e.status >= 400 && e.status < 500) || e.status === 507 || failures > 4) throw e;
      await new Promise((done) => { setTimeout(done, 1000 * failures); });
    }
  }
}
