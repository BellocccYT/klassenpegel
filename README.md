# Klassenpegel

**Ruhe, die man sieht.** Ein freundlicher Lärmmonitor fürs Klassenzimmer – als eigenständige Web-App, ohne Konto, Werbung oder Aufnahme.

Bleibt die Klasse leise, wächst eine animierte Szene: Autos parken ein, Tiere kommen aus dem Dschungel, Fische bevölkern das Riff, eine Rakete fliegt von Planet zu Planet. Wird es zu laut, pausiert die Szene und reagiert sichtbar, aber nie bestrafend – außer man möchte es strenger.

> Inspiriert von der Idee hinter classroomnoisemonitor.com, aber mit eigenen Szenen, mehr Einstellungen, Belohnungssystem und Hai.

## Live-Deployment

- **Live-URL:** https://klassenpegel.funkkunst.de
- **GitHub-Repo:** https://github.com/BellocccYT/klassenpegel
- **Hosting:** GitHub Pages mit Custom Domain, HTTPS aktiv und erzwungen
- **DNS:** Strato-CNAME `klassenpegel` → `bellocccyt.github.io`
- **Updates:** Push auf `main`; GitHub Pages baut automatisch. Bei geänderten Assets die Cache-Version in `sw.js` erhöhen.

Details und Alternativen stehen in **`DEPLOY.md`**.

## Schnellstart

**Windows**

1. `start.bat` doppelklicken.
2. Der Browser öffnet `http://localhost:8080`.
3. Mikrofon erlauben – oder unten auf **„Ohne Mikrofon testen“** klicken.

**macOS / Linux**

```bash
./start.sh
```

**Manuell**

```bash
python -m http.server 8080
# oder: python3 -m http.server 8080
```

Dann `http://localhost:8080` öffnen. Ein lokaler Server ist nötig, weil Browser den Mikrofonzugriff auf `file://` blockieren.

## Was drin ist

### Sechs eigene Themes

- **Ampel** – Autos rollen in ihre Parklücken, die Ampel zeigt den Pegel.
- **Dschungel** – ein Baum wächst, Tiere erscheinen in der Stille.
- **Ozean** – Fische ziehen ein. Bei anhaltendem Lärm taucht ein Hai auf.
- **Weltraum** – eine Rakete reist zu Planeten, am Ende wartet ein Alien.
- **Safari** – Tiere kommen zur goldenen Stunde aus der Weite.
- **Fokus** – ein atmender Lichtkern für ältere Klassen, Prüfungen und Stillarbeit.

Alle Szenen sind mit Canvas gezeichnet, reagieren live auf den Pegel und funktionieren offline.

### Einstellbar

- **Mikrofonauswahl:** Standardgerät oder ein bestimmtes Eingabegerät auswählen. Gerätenamen erscheinen nach der Freigabe; ein Wechsel während der Stunde misst den Raum automatisch neu ein.
- **Unterrichtsdauer:** 15, 30, 45, 60 Minuten oder eigener Wert (1–180).
- **Empfindlichkeit:** Sanft, Ausgewogen, Streng – plus Feinabstimmung per Slider (Pegel-Schwelle).
- **Anzahl der Ziele:** z. B. 3–30 Fische, 3–18 Autos, 3–12 Tiere, 3–9 Planeten. Gilt pro Theme und wird gespeichert.
- **Zeit pro Ziel:** frei einstellbar (10 Sek bis 15 Min) oder automatisch aus Dauer und Zielanzahl. Direkt darunter steht die **Gesamtdauer** der Szene und ob sie in die Stunde passt.
- **Alles auch während der Runde änderbar:** Ziele, Zeit pro Ziel und Hai-Appetit lassen sich im Zahnrad-Menü live anpassen; Fortschritt und Anzeige rechnen sofort neu.
- **Nächstes Ziel im Blick:** Live-Countdown bis zum nächsten Fisch/Auto/Tier inklusive Fortschrittsbalken – direkt im HUD.
- **Sound & SFX:** drei Klang-Stile (Sanft, Klar, Retro), Lautstärke, Warn-Ton bei Lärm, Countdown-Ticks in den letzten 10 Sekunden und eine Belohnungs-Fanfare.
- **Reaktion:** Lärm-Toleranz von 0,2 bis 2 Sekunden – wie lange es laut sein darf, bevor die Szene pausiert.
- **Hai-Appetit:** 1–5 Fische pro Angriff – nur im Ozean-Theme.
- **Fortschritt schützen:** Bei Lärm wird pausiert statt zurückgeworfen.
- **Töne:** sanfte Unlock- und Abschlussklänge.
- **Ruhigere Animationen** für empfindliche Augen.
- **Belohnung:** Auswahl aus mehreren Klassen-Belohnungen oder eigene Belohnung.

### Hai im Ozean

Wird es länger laut, schwimmt ein Hai heran und schnappt sich so viele Fische, wie unter **Hai-Appetit** eingestellt sind (1–5):

- Mit **„Sanft bleiben“** erschrickt er die Fische – der Fortschritt bleibt geschützt, die Fische tauchen nach dem Angriff wieder auf.
- Ohne Fortschrittsschutz **frisst er die eingestellte Anzahl** dauerhaft, die Klasse verliert die Ziele und kann sie durch neue Ruhe zurückgewinnen.
- Pro Lärmphase taucht der Hai höchstens einmal auf.

### Belohnung am Ende

Am Ende der Stunde erscheint eine Belohnungskarte. Standard ist **„Arbeit wird leichter“** (z. B. fünf Minuten weniger Hausaufgaben). Freigeschaltet wird sie ab **★★** – also ab 68 % ruhiger Zeit – und wenn die Stunde nicht zu früh abgebrochen wurde. Weitere Optionen: Hausaufgaben-Gutschein, Extra-Pause, Wunschlied, freie Sitzplatzwahl oder eine eigene Belohnung.

### Für echte Klassenzimmer

- Großer Vollbildmodus für Beamer und Smartboard (Taste **F**)
- Wake Lock: Der Bildschirm bleibt während der Stunde an
- Automatische Pause, wenn der Tab den Fokus verliert
- Live-Pegel, Lärm-Historie und Fortschrittsbalken
- Lokale Statistik: Stunden, ruhige Minuten, Ruhig-Anteil, längste Ruhephase, 7-Tage-Chart
- Demo-Modus mit Lärmregler, wenn kein Mikrofon erlaubt werden soll
- Komplett responsiv, auch für Tablet/Handy
- Installierbar als PWA, offline nutzbar

## Tastenkürzel

| Taste | Funktion |
| --- | --- |
| `Leertaste` | Pause / weiter |
| `F` | Vollbild |
| `M` | Töne an/aus |
| `1`–`6` | Theme direkt wählen (Dashboard) |
| `Esc` | Dialog schließen |

## Datenschutz

- Der Mikrofonstrom wird ausschließlich live im Browser ausgewertet.
- Es wird **nichts aufgezeichnet, gespeichert oder übertragen**.
- Einstellungen und Verlauf liegen im `localStorage` dieses Geräts und lassen sich mit einem Klick löschen.
- Keine Anmeldung, keine Cookies, kein Tracking, keine externen Requests im Betrieb.

## URL-Parameter zum Teilen

Ein Setup lässt sich per Link öffnen:

```
/?theme=ocean&minutes=30&goal=12&reward=extra-break
```

Unterstützt: `theme` (`traffic`, `jungle`, `ocean`, `space`, `safari`, `focus`), `minutes` (1–180), `goal` (Anzahl Ziele), `interval` (Sekunden pro Ziel), `shark` (1–5 Fische pro Angriff), `sfx` (`soft`, `clear`, `retro`), `volume` (0–100), `tolerance` (0,2–2 Sekunden), `reward` (`work-easier`, `homework-pass`, `extra-break`, `wish-song`, `seat-free`, `custom`) und `demo=1` für den direkten Demo-Start.

## Projektstruktur

```
index.html
css/styles.css
js/
  core.js            Hilfsfunktionen, Theme-Registry, Sounds
  audio.js           Mikrofonpegel, Kalibrierung, Gerätewahl
  store.js           localStorage, Verlauf, Statistik
  app.js             App-Controller, Session, Reward, Hai-Trigger, Rundenplanung
  scenes/
    base.js          Canvas-Lebenszyklus, Partikel, dynamische Zielanzahl
    traffic.js       Ampel
    jungle.js        Dschungel
    ocean.js         Ozean inkl. Hai
    space.js         Weltraum
    safari.js        Safari
    focus.js         Fokus
assets/
  fonts/             lokal eingebettete Schriften
  icons/             PWA-Icons inkl. maskable Variante
manifest.webmanifest
sw.js                Offline-Cache
start.bat / start.sh
DEPLOY.md            Anleitung für Subdomain/Webspace
Klassenpegel-upload.zip  fertiges Upload-Paket
```

## Auf eine Subdomain hochladen

Die App ist eine statische Website. Alles, was du für den Upload brauchst, steht in **`DEPLOY.md`**. Das fertige Paket liegt als **`Klassenpegel-upload.zip`** bereit und enthält nur die benötigten Dateien (`index.html`, `css/`, `js/`, `assets/`, `manifest.webmanifest`, `sw.js`).

Voraussetzungen für den Live-Betrieb:

- Webspace mit **HTTPS** (sonst blockieren Browser Mikrofon und Service Worker)
- Subdomain z. B. `klassenpegel.funkkunst.de`
- Upload per Hosting-Panel/Dateimanager oder FTP/SFTP

Nach dem Upload einmal `https://deine-subdomain.funkkunst.de/?demo=1` testen und anschließend das Mikrofon freigeben.

## Browser

Empfohlen: aktuelles Chrome, Edge oder Safari. Mikrofonzugriff benötigt `https://` oder `localhost`. Auf Smartboards am besten Vollbild und die Browser-Zoomstufe auf 100 % lassen.

---

Gebaut für echte Klassenzimmer. Kein Abo, kein Konto, keine Aufnahme.
