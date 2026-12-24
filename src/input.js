// Keyboard, mouse and touch, all turned into the same few numbers
export class Input {
  constructor(el) {
    Object.assign(this, {
      x: 0,
      y: 0,
      lookX: 0,
      lookY: 0,
      zoom: 0,
      run: false,
      jump: false,
      use: false,
      on: false,
      analog: false,
      fast: false,
      keys: new Set(),
    });
    const K = this.keys,
      move = () => {
        this.x = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
        this.y = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
        this.run = K.has('ShiftLeft') || K.has('ShiftRight');
        this.fast = K.has('KeyT');
        this.jump2 = K.has('Space');
        this.analog = false;
      };
    addEventListener('keydown', (e) => {
      if (!this.on) return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (!e.repeat) {
        if (e.code === 'Space') this.jump = true;
        if (e.code === 'KeyE' || e.code === 'Enter') this.use = true;
      }
      K.add(e.code);
      move();
    });
    addEventListener('keyup', (e) => {
      K.delete(e.code);
      move();
    });
    addEventListener('blur', () => {
      K.clear();
      move();
    });

    const look = (dx, dy, s) => {
      if (this.on) {
        this.lookX += dx * s;
        this.lookY += dy * s;
      }
    };
    // The mouse looks around without holding a button. Browsers that won't lock the pointer still work, up to the edge of the window
    this.lock = () => {
      if (!this.on || !el.requestPointerLock || document.pointerLockElement === el || this.free) return;
      try {
        const p = el.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch {
        /* looking still works */
      }
    };
    el.addEventListener('mousedown', this.lock);
    let ex = 0;
    addEventListener('mousemove', (e) => {
      const locked = document.pointerLockElement === el;
      if (this.free) return;
      look(clampStep(e.movementX), clampStep(e.movementY), 0.0024);
      ex = locked ? 0 : e.clientX < 24 ? -1 : e.clientX > innerWidth - 24 ? 1 : 0;
    });
    document.addEventListener('mouseleave', () => (ex = 0));
    this.edge = (dt) => {
      if (this.on && !this.free && ex) this.lookX += ex * dt * 1.9;
    };
    el.addEventListener(
      'wheel',
      (e) => {
        this.zoom += e.deltaY * 0.0008;
        e.preventDefault();
      },
      { passive: false },
    );
    // touch: left thumb walks, right thumb looks around
    const T = new Map(),
      stick = document.getElementById('stick'),
      nub = stick.firstElementChild;
    el.addEventListener(
      'touchstart',
      (e) => {
        document.body.classList.add('touch');
        for (const t of e.changedTouches)
          T.set(t.identifier, { x: t.clientX, y: t.clientY, left: t.clientX < innerWidth * 0.42, sx: t.clientX, sy: t.clientY });
        e.preventDefault();
      },
      { passive: false },
    );
    el.addEventListener(
      'touchmove',
      (e) => {
        for (const t of e.changedTouches) {
          const s = T.get(t.identifier);
          if (!s) continue;
          if (s.left) {
            const dx = (t.clientX - s.sx) / 52,
              dy = (t.clientY - s.sy) / 52,
              l = Math.max(1, Math.hypot(dx, dy));
            this.x = dx / l;
            this.y = -dy / l;
            this.analog = true;
            this.run = Math.hypot(dx, dy) > 1.35;
            nub.style.transform = `translate(${(dx / l) * 34}px, ${(dy / l) * 34}px)`;
          } else {
            look(t.clientX - s.x, t.clientY - s.y, 0.005);
            s.x = t.clientX;
            s.y = t.clientY;
          }
        }
        e.preventDefault();
      },
      { passive: false },
    );
    const end = (e) => {
      for (const t of e.changedTouches) {
        const s = T.get(t.identifier);
        if (s && s.left) {
          this.x = this.y = 0;
          this.run = false;
          nub.style.transform = '';
        }
        T.delete(t.identifier);
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    for (const [id, k] of [
      ['btn-use', 'use'],
      ['btn-jump', 'jump'],
    ])
      document.getElementById(id).addEventListener(
        'touchstart',
        (e) => {
          this[k] = true;
          e.preventDefault();
        },
        { passive: false },
      );
  }
}
const clampStep = (v) => Math.max(-120, Math.min(120, v || 0));
