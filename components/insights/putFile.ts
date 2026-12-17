/** Sends a file straight to storage through a one-time link. Null: sent; otherwise the message to show. */
export function putFile(signedUrl: string, file: File, contentType: string, onProgress: (percent: number) => void): Promise<string | null> {
  return new Promise((resolve) => {
    const req = new XMLHttpRequest();
    req.open("PUT", signedUrl);
    req.setRequestHeader("content-type", contentType);
    req.upload.onprogress = (ev) => ev.lengthComputable && onProgress(Math.round((ev.loaded / ev.total) * 100));
    req.onload = () =>
      resolve(
        req.status >= 200 && req.status < 300
          ? null
          : /size|large|exceed/i.test(req.responseText)
            ? "Fichier trop lourd."
            : `Envoi refusé (${req.status}).`,
      );
    req.onerror = () => resolve("La connexion a été interrompue. Réessayez.");
    req.send(file);
  });
}
