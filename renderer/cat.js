class CatPet {
  constructor(canvas) {
    this.canvas = canvas;

    const SCALE = 1.5;
    const dpr = window.devicePixelRatio || 1;
    this.W = 120;
    this.H = 80;
    this.canvas.width = this.W * dpr * SCALE;
    this.canvas.height = this.H * dpr * SCALE;
    this.canvas.style.width = Math.round(this.W * SCALE) + 'px';
    this.canvas.style.height = Math.round(this.H * SCALE) + 'px';

    this.ctx = canvas.getContext('2d');
    this.ctx.scale(dpr * SCALE, dpr * SCALE);

    this.state = 'sleeping';
    this.frame = 0;
    this.tick = 0;

    // ZZZ 파티클 (sleeping)
    this.zzzParticles = [];

    // 점 애니메이션 phase (thinking)
    this.dotPhase = 0;

    // 속도선 offset (running)
    this.speedOffset = 0;

    this.colors = {
      body:   '#c8b0f0',
      dark:   '#9a80cc',
      ear:    '#f0a0c0',
      eye:    '#2a1a5a',
      nose:   '#e888b0',
      white:  '#ffffff',
      bg:     'transparent',
    };

    this._loop();
  }

  setState(state) {
    if (this.state === state) return;
    this.state = state;
    this.frame = 0;
    this.tick = 0;
  }

  _loop() {
    this._update();
    this._draw();
    requestAnimationFrame(() => this._loop());
  }

  _update() {
    this.tick++;
    const fps = { sleeping: 2, thinking: 5, running: 10 }[this.state];
    const interval = Math.round(60 / fps);
    const maxFrames = { sleeping: 2, thinking: 4, running: 4 }[this.state];
    if (this.tick % interval === 0) {
      this.frame = (this.frame + 1) % maxFrames;
    }

    // ZZZ 파티클
    if (this.state === 'sleeping' && Math.random() < 0.018) {
      this.zzzParticles.push({
        x: 18 + Math.random() * 8,
        y: -22,
        alpha: 1,
        char: ['z', 'Z', 'z'][Math.floor(Math.random() * 3)],
        size: 9 + Math.random() * 4,
      });
    }
    this.zzzParticles = this.zzzParticles.filter(p => p.alpha > 0);
    this.zzzParticles.forEach(p => {
      p.y  -= 0.35;
      p.x  += 0.12;
      p.alpha -= 0.009;
    });

    this.dotPhase = (this.dotPhase + 0.06) % (Math.PI * 2);
    this.speedOffset = (this.speedOffset + 1.8) % 40;
  }

  _draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);

    ctx.save();
    ctx.translate(this.W / 2, this.H / 2);  // 중앙 기준

    if      (this.state === 'sleeping')  this._drawSleeping(ctx);
    else if (this.state === 'thinking')  this._drawThinking(ctx);
    else if (this.state === 'running')   this._drawRunning(ctx);

    ctx.restore();

    // ZZZ (sleeping)
    if (this.state === 'sleeping') {
      this.zzzParticles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = '#d4b0f8';
        ctx.font = `bold ${p.size}px Arial`;
        ctx.fillText(p.char, this.W / 2 + p.x, this.H / 2 + p.y);
        ctx.restore();
      });
    }

    // 생각 점 (thinking)
    if (this.state === 'thinking') {
      for (let i = 0; i < 3; i++) {
        const phase = this.dotPhase + i * (Math.PI * 2 / 3);
        const alpha = 0.35 + ((Math.sin(phase) + 1) / 2) * 0.65;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#d4b0f8';
        ctx.beginPath();
        ctx.arc(this.W / 2 + 20 + i * 8, this.H / 2 - 24 - Math.sin(phase) * 3, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ── helpers ──────────────────────────────────────────────────────────────
  _ears(ctx, lx, ly, rx, ry) {
    const c = this.colors;
    ctx.fillStyle = c.body;
    // 왼쪽 귀
    ctx.beginPath();
    ctx.moveTo(lx - 5, ly + 2);
    ctx.lineTo(lx + 4, ly + 2);
    ctx.lineTo(lx - 1, ly - 10);
    ctx.closePath(); ctx.fill();
    // 오른쪽 귀
    ctx.beginPath();
    ctx.moveTo(rx - 4, ry + 2);
    ctx.lineTo(rx + 5, ry + 2);
    ctx.lineTo(rx + 1, ry - 10);
    ctx.closePath(); ctx.fill();
    // 왼쪽 안쪽 귀
    ctx.fillStyle = c.ear;
    ctx.beginPath();
    ctx.moveTo(lx - 3, ly + 1);
    ctx.lineTo(lx + 2, ly + 1);
    ctx.lineTo(lx - 0, ly - 7);
    ctx.closePath(); ctx.fill();
    // 오른쪽 안쪽 귀
    ctx.beginPath();
    ctx.moveTo(rx - 2, ry + 1);
    ctx.lineTo(rx + 3, ry + 1);
    ctx.lineTo(rx + 0, ry - 7);
    ctx.closePath(); ctx.fill();
  }

  _cheeks(ctx, lx, ly, rx, ry) {
    const c = this.colors;
    ctx.fillStyle = c.ear;
    ctx.globalAlpha = 0.45;
    [lx, rx].forEach(bx => {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(bx + i * 3, ly + i * 0.4, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  _openEyes(ctx, lx, ly, rx, ry, ox = 0, oy = 0) {
    const c = this.colors;
    [[lx, ly], [rx, ry]].forEach(([ex, ey]) => {
      ctx.fillStyle = c.white;
      ctx.beginPath();
      ctx.ellipse(ex + ox, ey + oy, 4.5, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.eye;
      ctx.beginPath();
      ctx.ellipse(ex + ox + 0.5, ey + oy, 2.8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.white;
      ctx.beginPath();
      ctx.arc(ex + ox + 1.5, ey + oy - 1.5, 1.2, 0, Math.PI * 2); ctx.fill();
    });
  }

  _closedEyes(ctx, lx, ly, rx, ry) {
    const c = this.colors;
    ctx.strokeStyle = c.eye;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    [[lx, ly], [rx, ry]].forEach(([ex, ey]) => {
      ctx.beginPath();
      ctx.moveTo(ex - 4, ey);
      ctx.quadraticCurveTo(ex, ey - 4, ex + 4, ey);
      ctx.stroke();
    });
  }

  // ── states ────────────────────────────────────────────────────────────────
  _drawSleeping(ctx) {
    const c = this.colors;
    const bob = this.frame === 0 ? 0 : 1.5;
    ctx.translate(0, bob);

    // 꼬리
    ctx.strokeStyle = c.body;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(26, 5);
    ctx.bezierCurveTo(42, -8, 44, 18, 28, 22);
    ctx.stroke();

    // 몸통
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(6, 13, 24, 16, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // 앞발 (접혀있음)
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.ellipse(-4, 24, 10, 5, 0, 0, Math.PI * 2); ctx.fill();

    // 머리
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.arc(-10, -2, 14, 0, Math.PI * 2); ctx.fill();

    // 귀
    this._ears(ctx, -20, -10, -3, -13);

    // 눈 (감은)
    this._closedEyes(ctx, -15, -3, -5, -3);

    // 코
    ctx.fillStyle = c.nose;
    ctx.beginPath();
    ctx.ellipse(-10, 3, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();

    // 볼터치
    this._cheeks(ctx, -22, 3, -2, 3);
  }

  _drawThinking(ctx) {
    const c = this.colors;
    const f = this.frame;

    // 꼬리
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(13, 20);
    ctx.bezierCurveTo(26, 12, 24, 28, 12, 26);
    ctx.stroke();

    // 몸통
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(0, 16, 14, 12, 0, 0, Math.PI * 2); ctx.fill();

    // 앞발
    if (f >= 2) {
      // 턱에 발 올리기 (생각 포즈)
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(12, 5, 8, 6, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.arc(14, 7, 2, 0, Math.PI * 2); ctx.fill();
      // 반대쪽 앞발
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(-7, 26, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.ellipse(-6, 26, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.ellipse(6, 26, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 머리
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.arc(0, -3, 14, 0, Math.PI * 2); ctx.fill();

    // 귀
    this._ears(ctx, -10, -12, 5, -14);

    // 눈 (생각하는 방향으로 이동)
    const ox = f >= 1 ? -2 : 0;
    const oy = f >= 1 ? -2 : 0;
    this._openEyes(ctx, -7, -4, 7, -4, ox, oy);

    // 코
    ctx.fillStyle = c.nose;
    ctx.beginPath();
    ctx.ellipse(0, 2, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();

    // 볼터치
    this._cheeks(ctx, -13, 3, 4, 3);
  }

  _drawRunning(ctx) {
    const c = this.colors;
    const f = this.frame;
    const bobY = (f === 1 || f === 3) ? -2 : 2;
    ctx.translate(0, bobY);

    // 속도선
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#d0b8f8';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    [[-5, 0], [0, 5], [5, -3]].forEach(([dy, dx]) => {
      const x0 = 22 + dx - this.speedOffset % 20;
      ctx.beginPath();
      ctx.moveTo(x0,      dy);
      ctx.lineTo(x0 + 14, dy);
      ctx.stroke();
    });
    ctx.restore();

    // 꼬리 (흔들기)
    const tw = (f < 2) ? 1 : -1;
    ctx.strokeStyle = c.body;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.bezierCurveTo(30, -8 + tw * 14, 34, 4 + tw * 8, 24, 10);
    ctx.stroke();

    // 몸통 (수평 타원)
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(0, 5, 20, 11, -0.12, 0, Math.PI * 2); ctx.fill();

    // 다리 4개 (달리기 사이클)
    const legPairs = [
      { fl: -0.8, fr:  0.5, bl:  0.7, br: -0.7 },  // frame 0
      { fl: -0.1, fr: -0.1, bl:  0.1, br:  0.1 },  // frame 1 (모임)
      { fl:  0.8, fr: -0.5, bl: -0.7, br:  0.7 },  // frame 2
      { fl:  0.1, fr:  0.1, bl: -0.1, br: -0.1 },  // frame 3 (모임)
    ];
    const lp = legPairs[f];
    const drawLeg = (bx, by, angle) => {
      const len = 13;
      const ex = bx + Math.sin(angle) * len;
      const ey = by + Math.abs(Math.cos(angle)) * len;
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 4, 3, angle * 0.5, 0, Math.PI * 2); ctx.fill();
    };
    drawLeg(-8,  12, lp.fl);
    drawLeg(-3,  13, lp.fr);
    drawLeg(11,  12, lp.bl);
    drawLeg(16,  12, lp.br);

    // 머리 (약간 앞으로 기울음)
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.arc(-15, -4, 13, 0, Math.PI * 2); ctx.fill();

    // 귀 (달릴 때 뒤로 눕힌 형태 — 납작한 삼각형, 뒤 방향)
    ctx.fillStyle = c.body;
    // 왼쪽 귀
    ctx.beginPath();
    ctx.moveTo(-24, -12); ctx.lineTo(-15, -13); ctx.lineTo(-21, -22); ctx.closePath(); ctx.fill();
    // 오른쪽 귀
    ctx.beginPath();
    ctx.moveTo(-15, -13); ctx.lineTo(-7,  -12); ctx.lineTo(-10, -22); ctx.closePath(); ctx.fill();
    // 안쪽 귀
    ctx.fillStyle = c.ear;
    ctx.beginPath();
    ctx.moveTo(-22, -13); ctx.lineTo(-16, -14); ctx.lineTo(-20, -19); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14, -14); ctx.lineTo(-8,  -13); ctx.lineTo(-10, -19); ctx.closePath(); ctx.fill();

    // 눈 (앞을 보는)
    this._openEyes(ctx, -19, -4, -9, -5);

    // 코
    ctx.fillStyle = c.nose;
    ctx.beginPath();
    ctx.ellipse(-14, 1, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();

    // 볼터치
    this._cheeks(ctx, -24, 2, -8, 2);
  }
}

window.catPet = null;

window.setPetState = (state) => {
  if (window.catPet) window.catPet.setState(state);
};

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('cat-canvas');
  if (canvas) window.catPet = new CatPet(canvas);
});
