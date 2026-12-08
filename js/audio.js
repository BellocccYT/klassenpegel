/* =========================================================
   Microphone level engine – entirely local
   ========================================================= */
(function () {
  "use strict";

  const KP = window.KP;

  class AudioEngine {
    constructor() {
      this.stream = null;
      this.ctx = null;
      this.source = null;
      this.analyser = null;
      this.buffer = null;
      this.active = false;
      this.level = 0;
      this.db = -90;
      this.dbSmooth = -72;
      this.noiseFloor = -60;
      this.marginDb = 12;
      this._raf = null;
      this._last = 0;
      this._calib = null;
      this._loop = this._loop.bind(this);
    }

    dbToNorm(db) {
      return KP.clamp((db + 72) / 54, 0, 1);
    }

    get thresholdDb() {
      return this.noiseFloor + this.marginDb;
    }

    get thresholdNorm() {
      return this.dbToNorm(this.thresholdDb);
    }

    setMargin(marginDb) {
      this.marginDb = KP.clamp(marginDb, 4, 26);
    }

    async start(deviceId) {
      if (this.active) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const err = new Error("Mikrofon wird von diesem Browser nicht unterstützt.");
        err.code = "unsupported";
        throw err;
      }
      const baseAudio = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      };
      let stream;
      this.usedFallback = false;
      this.requestedDeviceId = deviceId || "";
      try {
        const audio = deviceId ? Object.assign({ deviceId: { exact: deviceId } }, baseAudio) : baseAudio;
        stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
      } catch (err) {
        if (deviceId && (err.name === "OverconstrainedError" || err.name === "NotFoundError")) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: baseAudio, video: false });
            this.usedFallback = true;
          } catch (err2) {
            throw err2;
          }
        } else {
          throw err;
        }
      }

      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        stream.getTracks().forEach((t) => t.stop());
        const err = new Error("Web Audio wird nicht unterstützt.");
        err.code = "unsupported";
        throw err;
      }

      this.stream = stream;
      const track = stream.getAudioTracks()[0];
      const settings = track && track.getSettings ? track.getSettings() : {};
      this.deviceId = (settings && settings.deviceId) || deviceId || "";
      this.deviceLabel = (track && track.label) || "";
      this.ctx = new AC();
      try {
        await this.ctx.resume();
      } catch (e) {
        /* some browsers resume automatically on later gestures */
      }
      this.source = this.ctx.createMediaStreamSource(stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0;
      this.source.connect(this.analyser);
      this.buffer = new Float32Array(this.analyser.fftSize);
      this.active = true;
      this._last = performance.now();
      this._raf = requestAnimationFrame(this._loop);
      return true;
    }

    _loop(ts) {
      if (!this.active) return;
      this._raf = requestAnimationFrame(this._loop);
      const dt = Math.min(0.1, Math.max(0.001, (ts - this._last) / 1000 || 0.016));
      this._last = ts;

      let rms = 0;
      if (this.analyser) {
        this.analyser.getFloatTimeDomainData(this.buffer);
        let sum = 0;
        for (let i = 0; i < this.buffer.length; i++) {
          const v = this.buffer[i];
          sum += v * v;
        }
        rms = Math.sqrt(sum / this.buffer.length);
      }
      const targetDb = KP.clamp(20 * Math.log10(rms + 1e-7), -100, -4);
      const tau = targetDb > this.dbSmooth ? 0.055 : 0.26;
      this.dbSmooth += (targetDb - this.dbSmooth) * (1 - Math.exp(-dt / tau));
      this.db = this.dbSmooth;
      this.level = this.dbToNorm(this.dbSmooth);

      if (this._calib) {
        const c = this._calib;
        const elapsed = ts - c.start;
        if (elapsed > 500 && elapsed < c.duration) {
          c.samples.push(this.dbSmooth);
        }
        if (c.onProgress) c.onProgress(KP.clamp(elapsed / c.duration));
        if (elapsed >= c.duration) {
          const samples = c.samples.slice().sort((a, b) => a - b);
          let median = this.dbSmooth;
          if (samples.length) {
            median = samples[Math.floor(samples.length * 0.45)];
          }
          this.noiseFloor = KP.clamp(median, -82, -28);
          this._calib = null;
          c.resolve(this.noiseFloor);
        }
      }
    }

    calibrate(duration = 3200, onProgress) {
      return new Promise((resolve) => {
        this._calib = {
          start: performance.now(),
          duration,
          samples: [],
          onProgress,
          resolve,
        };
      });
    }

    cancelCalibration() {
      if (this._calib) {
        const c = this._calib;
        this._calib = null;
        c.resolve(null);
      }
    }

    stop() {
      if (this._raf) cancelAnimationFrame(this._raf);
      this._raf = null;
      this.active = false;
      this.cancelCalibration();
      if (this.stream) {
        this.stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch (e) {
            /* ignore */
          }
        });
      }
      if (this.ctx) {
        this.ctx.close().catch(() => {});
      }
      this.stream = null;
      this.source = null;
      this.analyser = null;
      this.buffer = null;
      this.ctx = null;
      this.level = 0;
      this.db = -90;
      this.dbSmooth = -72;
      this.deviceId = "";
      this.deviceLabel = "";
      this.usedFallback = false;
    }
  }

  KP.AudioEngine = AudioEngine;

  KP.describeMicError = (err) => {
    const name = (err && (err.name || err.code)) || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Der Mikrofonzugriff wurde abgelehnt. Du kannst ihn in den Browser-Einstellungen erlauben – oder Klassenpegel im Demo-Modus ausprobieren.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "Es wurde kein Mikrofon gefunden. Schließe ein Mikrofon an oder teste die App im Demo-Modus.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Das Mikrofon wird gerade von einem anderen Programm verwendet. Schließe das andere Programm und versuche es erneut.";
    }
    if (name === "unsupported") {
      return "Dieser Browser unterstützt den Mikrofonzugriff nicht. Nutze bitte eine aktuelle Version von Chrome, Edge oder Safari.";
    }
    if (window.location.protocol === "file:") {
      return "Mikrofonzugriff braucht eine sichere Verbindung. Starte die App über den lokalen Server (start.bat) statt direkt aus der Datei.";
    }
    return "Das Mikrofon konnte nicht gestartet werden. Bitte prüfe die Browser-Berechtigungen und versuche es erneut.";
  };
})();
