// 手機方向掣（支援多指、手指滑過第二粒掣）+ 鍵盤 + 拖動畫面望周圍
export class Controls {
  constructor(pad, canvas) {
    this.k = { up: false, down: false, left: false, right: false }; this.keys = { ...this.k }; this.look = { x: 0, y: 0, on: false }; this.ptr = new Map(); this.enabled = false;
    const btn = [...pad.querySelectorAll('button')]; this.btn = btn;
    const at = (x, y) => { let best = null, bd = 1e9; for (const b of btn) { const r = b.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = dx * dx + dy * dy; if (d < bd) { bd = d; best = b; } } return bd < 22 * 22 ? best.dataset.k : null; };
    const sync = () => { for (const b of btn) { const on = [...this.ptr.values()].includes(b.dataset.k); this.k[b.dataset.k] = on; b.classList.toggle('on', on || this.keys[b.dataset.k]); } }; this.sync = sync;
    pad.addEventListener('pointerdown', e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, at(e.clientX, e.clientY)); sync(); });
    pad.addEventListener('pointermove', e => { if (this.ptr.has(e.pointerId)) { this.ptr.set(e.pointerId, at(e.clientX, e.clientY)); sync(); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { this.ptr.delete(e.pointerId); sync(); });
    pad.addEventListener('contextmenu', e => e.preventDefault());
    const M = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    addEventListener('keydown', e => { if (e.code === 'Space' && this.enabled) { e.preventDefault(); document.activeElement?.blur(); if (!e.repeat) this.onMeow?.(); return; } if (e.key === 'Shift' && this.enabled) { if (!e.repeat) this.onJump?.(); return; } const k = M[e.code]; if (k && this.enabled) { this.keys[k] = true; sync(); e.preventDefault(); } }); addEventListener('keyup', e => { const k = M[e.code]; if (k) { this.keys[k] = false; sync(); } });
    let id = null, sx = 0, sy = 0; canvas.addEventListener('pointerdown', e => { if (!this.enabled || id !== null) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; this.look.on = true; canvas.setPointerCapture(id); }); canvas.addEventListener('pointermove', e => { if (e.pointerId !== id) return; this.look.x = Math.max(-1.3, Math.min(1.3, (e.clientX - sx) / 140)); this.look.y = Math.max(-.5, Math.min(1, (e.clientY - sy) / 200)); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => { if (e.pointerId === id) { id = null; this.look.on = false; this.look.x = this.look.y = 0; } });
    addEventListener('blur', () => this.clear());
  }
  clear() { this.ptr.clear(); for (const k in this.keys) this.keys[k] = false; this.sync(); }
  get(k) { return this.k[k] || this.keys[k]; }
}
