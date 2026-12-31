// Şu anki saat, tarih ve havaya göre room.svg dosyasını üretir.
import { readFileSync, writeFileSync } from 'node:fs';
import { renderRoom } from './room.mjs';

const cfg = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8'));
const now = new Date();
const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: cfg.timezone, year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
}).formatToParts(now).map(x => [x.type, +x.value]));
const tz = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - now.getTime()) / 9e5) / 4;

function kind(code) {
  if (code >= 95) return 'thunder';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code >= 45) return 'fog';
  return code >= 2 ? 'cloudy' : 'clear';
}

let weather = 'clear';
try {
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}&current=weather_code`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const code = (await res.json()).current?.weather_code;
  if (typeof code !== 'number') throw new Error('weather_code yok');
  weather = kind(code);
} catch (e) {
  console.warn('Hava durumu alınamadı, açık hava çiziliyor:', e.message);
}

const state = { hour: p.hour + p.minute / 60, month: p.month, day: p.day, lat: cfg.lat, lon: cfg.lon, tz, weather };
writeFileSync(new URL('./room.svg', import.meta.url), renderRoom(state));
console.log(state);
