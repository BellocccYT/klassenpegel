# Klassenpegel auf eine Subdomain hochladen

> **Aktueller Stand:** Die Seite ist im GitHub-Repo [`BellocccYT/klassenpegel`](https://github.com/BellocccYT/klassenpegel) veröffentlicht und GitHub Pages ist mit der Custom Domain **`klassenpegel.funkkunst.de`** eingerichtet. Der Build war erfolgreich. Es fehlt nur noch der DNS-CNAME bei Strato:
>
> | Typ | Host/Name | Ziel/Wert | TTL |
> | --- | --- | --- | --- |
> | CNAME | `klassenpegel` | `bellocccyt.github.io` | 300 |
>
> Danach übernimmt GitHub Pages die HTTPS-Einrichtung automatisch. Anschließend unter **Settings → Pages → Enforce HTTPS** aktivieren.

Die App ist eine **reine statische Website**. Es gibt keinen Server-Code, keine Datenbank und keine Build-Schritte. Du brauchst nur Webspace mit HTTPS und die Dateien aus diesem Projekt.

## Voraussetzungen

- **HTTPS** auf der Subdomain (z. B. Let's Encrypt über das Hosting-Panel). Ohne HTTPS blockieren Browser den Mikrofonzugriff und den Service Worker.
- Ein Ziel, z. B. `klassenpegel.funkkunst.de` oder `pegel.funkkunst.de`.
- Zugriff auf das Hosting-Panel oder per FTP/SFTP.

## Variante 1: Hosting-Panel mit Dateimanager (empfohlen)

Funktioniert bei den meisten deutschen Hostern (IONOS, Strato, All-Inkl, Hetzner, Plesk, cPanel …):

1. Im Hosting-Panel eine **Subdomain** anlegen, z. B. `klassenpegel.funkkunst.de`.
2. Das Dokumentenverzeichnis der Subdomain öffnen (meist `public_html`, `httpdocs` oder ein eigener Ordner).
3. Den Inhalt von **`Klassenpegel-upload.zip`** dort entpacken bzw. alle Dateien hochladen:
   ```
   index.html
   manifest.webmanifest
   sw.js
   CNAME
   .nojekyll
   css/
   js/
   assets/
   ```
4. SSL/HTTPS für die Subdomain aktivieren.
5. `https://klassenpegel.funkkunst.de` öffnen und das Mikrofon testen.

Wichtig: Die `index.html` muss direkt im Web-Root der Subdomain liegen, nicht in einem zusätzlichen Unterordner – es sei denn, du willst die App bewusst unter z. B. `funkkunst.de/klassenpegel/` betreiben.

## Variante 2: FTP / SFTP

1. Subdomain im Panel anlegen und SSL aktivieren.
2. Mit FileZilla o. Ä. verbinden.
3. Den Inhalt des ZIPs in das Dokumentenverzeichnis der Subdomain hochladen.
4. Rechte: Dateien `644`, Ordner `755` (Standard).
5. `https://deine-subdomain.funkkunst.de` aufrufen.

## Variante 3: Netlify / Cloudflare Pages / Vercel + eigene Subdomain

Wenn du die Dateien lieber über einen Static-Host ausliefern willst:

1. ZIP bzw. Projekt bei Netlify/Cloudflare Pages/Vercel als statische Seite hochladen.
2. Dort die eigene Domain `klassenpegel.funkkunst.de` hinzufügen.
3. Bei deinem DNS-Anbieter den angezeigten **CNAME** für die Subdomain eintragen.
4. Warten, bis HTTPS aktiv ist.

Das ist besonders praktisch, wenn du kein FTP mehr nutzen willst. Für den Betrieb reicht der kostenlose Tarif.

## Variante 4: GitHub Pages (funktioniert wie funkkunst.de)

Funkkunst.de läuft bereits über GitHub Pages (`BellocccYT/smoothradio`, Custom Domain `funkkunst.de`). Für Klassenpegel ist ein eigenes Pages-Projekt am saubersten:

1. Neues öffentliches GitHub-Repo anlegen, z. B. `BellocccYT/klassenpegel`.
2. Den Inhalt des ZIPs ins Repo-Root legen – inklusive `.nojekyll`.
3. Eine Datei **`CNAME`** mit genau einer Zeile anlegen:
   ```
   klassenpegel.funkkunst.de
   ```
4. Im Repo unter **Settings → Pages** als Quelle `main` / `/ (root)` wählen.
5. Bei **Strato DNS** einen CNAME-Eintrag anlegen:
   - Host/Name: `klassenpegel`
   - Ziel/Wert: `bellocccyt.github.io`
   - TTL: 300 oder Standard
6. Warten, bis GitHub die Domain verifiziert hat. Danach in den Pages-Einstellungen **Enforce HTTPS** aktivieren.
7. `https://klassenpegel.funkkunst.de` testen.

Wichtig: GitHub Pages liefert immer nur eine Custom Domain pro Pages-Site aus. Die bestehende `funkkunst.de`-Seite bleibt unberührt; die Subdomain ist ein eigenes Pages-Projekt.

## Automatisierter GitHub-Upload

Wenn `gh` auf dem Rechner eingeloggt ist, kann der Upload in wenigen Schritten erfolgen:

```bash
cd klassenpegel
git init
git add .
git commit -m "Klassenpegel"
git branch -M main
git remote add origin https://github.com/BellocccYT/klassenpegel.git
git push -u origin main
```

Danach Pages aktivieren und den CNAME bei Strato setzen. Der Rest passiert automatisch über GitHub Pages.

## Was NICHT auf den Server muss

Diese Dateien sind nur für die lokale Entwicklung bzw. Dokumentation:

- `README.md`
- `DEPLOY.md`
- `start.bat`
- `start.sh`
- `Klassenpegel-upload.zip`
- ggf. `.git/`

Der ZIP-Inhalt enthält nur die benötigten Dateien.

## Nach dem Upload prüfen

1. **Startseite:** Design lädt, Theme-Karten sind sichtbar.
2. **Mikrofon:** Beim Start erscheint die Browser-Freigabe. Unter „Mikrofon“ werden Geräte angezeigt.
3. **Demo:** `https://deine-subdomain.funkkunst.de/?demo=1` startet ohne Mikrofon.
4. **PWA:** In Chrome/Edge erscheint „Installieren“ in der Adressleiste.
5. **Offline:** Nach dem ersten Laden einmal neu laden – die App sollte auch offline starten.
6. **Mikrofonwechsel:** Im Zahnrad-Menü ein anderes Mikrofon wählen → die App misst neu ein.

## Updates später

1. Neue Dateien hochladen (gleiche Struktur).
2. Die Cache-Version in `sw.js` erhöhen:
   ```js
   const CACHE = "klassenpegel-v14";
   ```
   Beim nächsten Update z. B. auf `v15` setzen.
3. Seite zweimal neu laden, damit der neue Service Worker aktiv wird.

## Subdomain vs. Unterordner

- **Subdomain** (empfohlen): `https://klassenpegel.funkkunst.de`  
  Dateien liegen im Root des Subdomain-Ordners. Alle relativen Pfade funktionieren.
- **Unterordner**: `https://funkkunst.de/klassenpegel/`  
  Dateien in den Ordner `klassenpegel` legen. Funktioniert ebenfalls, solange der Ordner der Web-Root für diese App ist.

## Datenschutz / Rechtliches

- Die App lädt keine externen Ressourcen; Schriften und Icons liegen lokal.
- Mikrofon-Audio wird nur im Browser ausgewertet und nicht übertragen.
- Wenn die Seite öffentlich erreichbar ist, empfiehlt sich eine kurze Datenschutzerklärung auf der Subdomain bzw. ein Verweis auf die Datenschutzerklärung von Funkkunst.de. Die App selbst speichert Einstellungen und Verlauf nur im `localStorage` des jeweiligen Geräts.
- Für Schul-Einsatz: Keine Anmeldung, kein Tracking, keine Speicherung von Audio.
