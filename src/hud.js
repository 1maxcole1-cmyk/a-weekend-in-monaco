import { clamp } from './kit.js';
import { MENU } from './cafe.js';

const $ = (id) => document.getElementById(id);

export const GOALS = [
  { id: 'coffee', text: 'Order something at Le Petit Quai' },
  { id: 'sit', text: 'Sit down and finish it' },
  { id: 'harbor', text: 'Jump in the harbor' },
  { id: 'pool', text: 'Swim in the big pool' },
  { id: 'wheel', text: 'Ride the big wheel' },
  { id: 'casino', text: 'Go up and see the casino' },
  { id: 'night', text: 'Stay out until it gets dark' },
];

export class Hud {
  constructor(world, onOrder) {
    this.world = world;
    this.money = 500;
    this.done = new Set();
    this.marks = [];
    $('goals').innerHTML = GOALS.map((g) => `<li id="g-${g.id}">${g.text}</li>`).join('');
    $('menu-list').innerHTML = MENU.map(
      (d, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd><span><b>${d.name}</b><small>${d.note}</small></span><em>€${d.price}</em></button>`,
    ).join('');
    $('menu-list').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) onOrder(MENU[+b.dataset.i]);
    });
    $('menu-close').addEventListener('click', () => onOrder(null));
    addEventListener('keydown', (e) => {
      if (!this.menuOpen) return;
      const d = MENU[+e.key - 1];
      if (d) onOrder(d);
      else if (e.code === 'Escape') onOrder(null);
    });
    this.map = this.drawMap();
    this.ctx = $('map').getContext('2d');
    this.pay(0);
  }

  drawMap() {
    // the minimap is painted from the same data as the city
    const w = this.world,
      n = w.n,
      S = n / 2,
      c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'),
      im = g.createImageData(S, S),
      d = im.data;
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const k = j * 2 * n + i * 2,
          o = (j * S + i) * 4;
        let v = [226, 219, 203];
        if (w.land[k] < 127) v = [70, 126, 146];
        else if (w.pier[k]) v = [176, 142, 104];
        else if (w.pool[k] > 127) v = [84, 196, 214];
        else if (w.building[k] > 127) v = [196, 178, 150];
        else if (w.road[k] > 127) v = [252, 250, 244];
        else if (w.green[k] > 127) v = [142, 168, 112];
        else if (w.sand[k] > 127) v = [240, 216, 160];
        d[o] = v[0];
        d[o + 1] = v[1];
        d[o + 2] = v[2];
        d[o + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    return c;
  }

  minimap(p) {
    const g = this.ctx,
      S = g.canvas.width,
      k = 1.15,
      w = this.world;
    g.save();
    g.clearRect(0, 0, S, S);
    g.beginPath();
    g.arc(S / 2, S / 2, S / 2, 0, 7);
    g.clip();
    g.fillStyle = '#467e92';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.rotate(p.camYaw + Math.PI);
    g.scale(k * 2, k * 2);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.map, -(p.x - w.x0) / 2, -(p.z - w.z0) / 2);
    g.restore();
    const ca = Math.cos(p.camYaw + Math.PI),
      sa = Math.sin(p.camYaw + Math.PI);
    for (const m of this.marks) {
      if (this.done.has(m.id)) continue;
      let dx = (m.x - p.x) * k,
        dz = (m.z - p.z) * k,
        x = dx * ca - dz * sa,
        y = dx * sa + dz * ca;
      const l = Math.hypot(x, y),
        R = S / 2 - 13;
      if (l > R) {
        x *= R / l;
        y *= R / l;
      }
      g.beginPath();
      g.arc(S / 2 + x, S / 2 + y, l > R ? 5 : 7, 0, 7);
      g.fillStyle = '#c8452f';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#fff8e8';
      g.stroke();
    }
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate(p.camYaw - p.yaw);
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(8.5, 9);
    g.lineTo(0, 4.5);
    g.lineTo(-8.5, 9);
    g.closePath();
    g.fillStyle = '#17302c';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = '#fff8e8';
    g.stroke();
    g.restore();
  }

  prompt(t) {
    if (t === this.last) return;
    this.last = t;
    const p = $('prompt');
    p.classList.toggle('show', !!t);
    if (t) p.lastElementChild.textContent = t;
    document.body.classList.toggle('can-use', !!t);
  }
  toast(t) {
    const e = $('toast');
    e.textContent = t;
    e.classList.add('show');
    clearTimeout(this.tt);
    this.tt = setTimeout(() => e.classList.remove('show'), 3200);
  }
  pay(n) {
    this.money -= n;
    $('money').textContent = '€' + this.money;
  }
  finish(id) {
    if (this.done.has(id)) return false;
    this.done.add(id);
    $('g-' + id).classList.add('done');
    if (this.done.size === GOALS.length) setTimeout(() => this.toast('That is your whole list. The weekend is all yours.'), 3600);
    return true;
  }
  menu(open) {
    this.menuOpen = open;
    $('menu').classList.toggle('show', open);
    if (open && document.pointerLockElement) document.exitPointerLock();
  }
  clock(hour) {
    const d = ['Friday', 'Saturday', 'Sunday'][Math.floor(hour / 24) % 3],
      h = Math.floor(hour) % 24,
      m = Math.floor((hour % 1) * 12) * 5,
      t = `${d} ${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
    if (t !== this.time) $('clock').textContent = this.time = t;
  }

  drink(level) {
    const e = $('drink');
    e.classList.toggle('show', level != null);
    if (level != null) e.firstElementChild.style.width = clamp(level, 0, 1) * 100 + '%';
  }
}
