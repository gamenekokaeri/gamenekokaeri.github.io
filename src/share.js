import { lang, tr } from './lang.js';

// ───────── 分享：複製文字同連結，等人自己貼去 SNS（Facebook、Instagram 唔收網站帶過去嘅文字）─────────
const SITE = 'https://gamenekokaeri.github.io/'; // 改網址嘅話，index.html 嘅 og: 都要一齊改
const $ = (id) => document.getElementById(id); let timer = 0;

export function shareText(r) { // r = 今局結果（冇 = 只係介紹遊戲）
  if (!r) return `${tr('page')}\n${tr('lead')}\n${SITE}`;
  return [tr(r.win ? 'shareWin' : 'shareLose', { cat: tr(r.coat), t: r.time }), `${tr(r.level)} ⏱ ${r.time} 🐟 ${r.fish} 💥 ${r.hits}`, tr('shareAsk'), SITE].join('\n');
}
function show(html, sec) { const s = $('shared'); s.replaceChildren(...html); s.hidden = false; clearTimeout(timer); if (sec) timer = setTimeout(hide, sec * 1000); }
export function hide() { clearTimeout(timer); $('shared').hidden = true; }
const P = (k) => { const p = document.createElement('p'); p.textContent = tr(k); return p; };
export async function share(r) {
  const text = shareText(r); let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { } // 有啲 app 內置瀏覽器唔畀複製
  if (ok) return show([P('copied'), P('copiedHint')], 4.5);
  const t = document.createElement('textarea'); t.readOnly = true; t.lang = lang; t.rows = 5; t.value = text; show([P('copyBy'), t]); t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch { } if (ok) show([P('copied'), P('copiedHint')], 4.5); // 舊方法都試埋，唔得先留低啲字畀人自己複製
}
addEventListener('pointerdown', (e) => { if (!$('shared').hidden && !e.target.closest('#shared')) hide(); });
