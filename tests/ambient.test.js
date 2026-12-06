'use strict';
// 背景聲音（js/ambient.js）：fake AudioContext + fake timer。另含 storage、app 靜態檢查與素材掃描。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Ambient = require('../js/ambient.js');
const Storage = require('../js/storage.js');
const I18n = require('../js/i18n.js');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://api.x.ai; base-uri 'none'; form-action 'none'";

// ---------------------------------------------------------------
// Fake Web Audio
// ---------------------------------------------------------------
class FakeParam {
  constructor(v) { this.value = v; this.calls = []; }
  setValueAtTime(v, t) { this.calls.push(['set', v, t]); this.value = v; }
  linearRampToValueAtTime(v, t) { this.calls.push(['linear', v, t]); this.value = v; }
  setTargetAtTime(v, t, c) { this.calls.push(['target', v, t, c]); this.value = v; }
  cancelScheduledValues(t) { this.calls.push(['cancel', t]); }
}

class FakeNode {
  constructor(ctx, kind) {
    this.ctx = ctx; this.kind = kind; this.connections = []; this.disconnected = false;
    ctx.nodes.push(this);
  }
  connect(dest) { this.connections.push(dest); this.disconnected = false; return dest; }
  disconnect() { this.connections = []; this.disconnected = true; }
  get alive() { return this.connections.length > 0; }
}

class FakeScheduled extends FakeNode {
  constructor(ctx, kind) { super(ctx, kind); this.started = null; this.stopAt = null; this.onended = null; this.ended = false; }
  start(when, offset) {
    if (this.started) throw new Error('start twice');
    this.started = { when: when || 0, offset: offset || 0 };
  }
  stop(when) { this.stopAt = Math.min(this.stopAt == null ? Infinity : this.stopAt, when || 0); }
}

function makeFakeContextClass(opts = {}) {
  const instances = [];
  class FakeAudioContext {
    constructor() {
      this.state = opts.initialState || 'suspended';
      this.sampleRate = opts.sampleRate || 8000;
      this.currentTime = 0;
      this.nodes = [];
      this.resumeCalls = 0;
      this.closeCalls = 0;
      this.destination = { kind: 'destination' };
      instances.push(this);
      if (opts.clock) opts.clock.contexts.push(this);
    }
    createGain() { const n = new FakeNode(this, 'gain'); n.gain = new FakeParam(1); return n; }
    createBiquadFilter() {
      const n = new FakeNode(this, 'biquad');
      n.type = 'lowpass'; n.frequency = new FakeParam(350); n.Q = new FakeParam(1);
      return n;
    }
    createBufferSource() {
      const n = new FakeScheduled(this, 'buffersource');
      n.buffer = null; n.loop = false; n.playbackRate = new FakeParam(1);
      return n;
    }
    createOscillator() {
      const n = new FakeScheduled(this, 'oscillator');
      n.type = 'sine'; n.frequency = new FakeParam(440);
      return n;
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels, length, sampleRate, duration: length / sampleRate,
        getChannelData: () => data,
        copyToChannel: (src) => data.set(src)
      };
    }
    resume() { this.resumeCalls++; this.state = 'running'; return Promise.resolve(); }
    close() { this.closeCalls++; this.state = 'closed'; return Promise.resolve(); }
    // 推進音訊時間：已到 stop 時間的 source 觸發 onended
    _advanceTo(sec) {
      this.currentTime = sec;
      for (const n of this.nodes) {
        if (n instanceof FakeScheduled && !n.ended && n.stopAt != null && n.stopAt <= sec) {
          n.ended = true;
          if (typeof n.onended === 'function') n.onended();
        }
      }
    }
    aliveNodes() { return this.nodes.filter((n) => n.alive); }
  }
  FakeAudioContext.instances = instances;
  return FakeAudioContext;
}

function makeClock() {
  let now = 0;
  let seq = 0;
  const queue = new Map();
  const clock = {
    contexts: [],
    now: () => now,
    setTimer(fn, ms) { const id = ++seq; queue.set(id, { at: now + Math.max(0, ms), fn }); return id; },
    clearTimer(id) { queue.delete(id); },
    pending: () => queue.size,
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let nextId = null, next = null;
        for (const [id, e] of queue) if (e.at <= end && (!next || e.at < next.at)) { next = e; nextId = id; }
        if (!next) break;
        queue.delete(nextId);
        now = next.at;
        for (const c of clock.contexts) c._advanceTo(now / 1000);
        next.fn();
      }
      now = end;
      for (const c of clock.contexts) c._advanceTo(now / 1000);
    }
  };
  return clock;
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setup(extra = {}) {
  const clock = makeClock();
  const Ctx = makeFakeContextClass({ clock, ...extra });
  const amb = Ambient.createAmbient({
    AudioContext: Ctx, now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    random: seededRandom(42)
  });
  return { clock, Ctx, amb, ctx: () => Ctx.instances[0] };
}

const flush = () => new Promise((r) => setImmediate(r));

// ---------------------------------------------------------------
// unlock / 手勢
// ---------------------------------------------------------------
test('no AudioContext is created until unlock(); start() before unlock is a clear no-op', async () => {
  const { Ctx, amb, clock } = setup();
  assert.equal(amb.isSupported(), true);
  assert.deepEqual(amb.start('rain'), { ok: false, error: 'locked' });
  amb.setVolume(0.5);
  assert.deepEqual(amb.scheduleTail(5), { ok: false, error: 'not-playing' });
  amb.stop();
  amb.fadeOutAndStop(2);
  amb.cancelTail();
  assert.equal((await amb.resume()).ok, false);
  clock.advance(60000);
  assert.equal(Ctx.instances.length, 0, 'nothing may create a context without a gesture');
  assert.equal(amb.getState().contextState, 'none');
  assert.equal(amb.getState().volume, 0.5);

  const p = amb.unlock();
  assert.equal(Ctx.instances.length, 1, 'unlock creates the context synchronously (inside the gesture)');
  const r = await p;
  assert.equal(r.ok, true);
  assert.equal(Ctx.instances[0].resumeCalls, 1);
  assert.equal(amb.getState().contextState, 'running');
  await amb.unlock();
  assert.equal(Ctx.instances.length, 1, 'second unlock reuses the context');
});

test('suspended / interrupted contexts are resumed on the next gesture', async () => {
  const { amb, ctx } = setup();
  await amb.unlock();
  ctx().state = 'interrupted';
  await amb.unlock();
  assert.equal(ctx().resumeCalls, 2);
  ctx().state = 'suspended';
  await amb.resume();
  assert.equal(ctx().resumeCalls, 3);
  assert.equal(ctx().state, 'running');
});

test('the master gain is volume × a conservative output cap and is connected to the destination', async () => {
  const { amb, ctx } = setup();
  await amb.unlock();
  const master = ctx().nodes.find((n) => n.kind === 'gain' && n.connections.includes(ctx().destination));
  assert.ok(master);
  assert.ok(Math.abs(master.gain.value - 0.35 * Ambient.MAX_OUTPUT) < 1e-9);
  assert.ok(Ambient.MAX_OUTPUT <= 0.6);
});

// ---------------------------------------------------------------
// 三種聲音
// ---------------------------------------------------------------
for (const kind of Ambient.KINDS) {
  test(`start('${kind}') builds a looping noise chain with filters and gains`, async () => {
    const { amb, ctx } = setup();
    await amb.unlock();
    const before = ctx().nodes.length;
    assert.deepEqual(amb.start(kind), { ok: true, kind });
    const created = ctx().nodes.slice(before);
    const loops = created.filter((n) => n.kind === 'buffersource' && n.loop === true);
    assert.ok(loops.length >= 1, 'looping BufferSource');
    for (const s of loops) {
      assert.ok(s.started, 'source started');
      assert.ok(s.buffer && s.buffer.length > ctx().sampleRate, 'buffer is a few seconds long');
    }
    assert.ok(created.some((n) => n.kind === 'biquad'), 'BiquadFilter');
    assert.ok(created.some((n) => n.kind === 'gain'), 'Gain');
    const st = amb.getState();
    assert.equal(st.kind, kind);
    assert.equal(st.playing, true);
    // 淡入：輸出 gain 從 0 線性升到某個 >0 值，1–2 秒
    const out = created.find((n) => n.kind === 'gain' && n.gain.calls.some((c) => c[0] === 'linear'));
    const ramp = out.gain.calls.find((c) => c[0] === 'linear');
    assert.ok(ramp[1] > 0 && ramp[1] <= 1);
    assert.ok(ramp[2] >= 1 && ramp[2] <= 2);
    if (kind === 'rain') {
      assert.ok(created.some((n) => n.kind === 'biquad' && n.type === 'highpass' && n.frequency.value >= 500 && n.frequency.value <= 800));
      assert.ok(created.some((n) => n.kind === 'biquad' && n.type === 'lowpass' && n.frequency.value >= 6000 && n.frequency.value <= 9000));
    }
    if (kind === 'ocean') {
      const oscs = created.filter((n) => n.kind === 'oscillator');
      assert.equal(oscs.length, 2, 'two LFOs');
      for (const o of oscs) {
        assert.ok(o.frequency.value >= 0.08 && o.frequency.value <= 0.15, `LFO ${o.frequency.value}Hz`);
        assert.ok(o.started);
        // OscillatorNode → GainNode → AudioParam
        for (const g of o.connections) {
          assert.equal(g.kind, 'gain');
          assert.ok(g.connections.every((p) => p instanceof FakeParam));
        }
      }
    }
    assert.ok(!ctx().nodes.some((n) => /worklet|constant/i.test(n.kind)));
  });
}

test('switching kinds fades the old chain out, then stops and disconnects it; the new one fades in', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  const mark0 = ctx().nodes.length;
  amb.start('rain');
  const rainOut = ctx().nodes.find((n) => n.kind === 'gain' && n.gain.calls.some((c) => c[0] === 'linear'));
  clock.advance(2000);
  const mark = ctx().nodes.length;
  amb.start('ocean');
  const fadeOut = rainOut.gain.calls.filter((c) => c[0] === 'linear').pop();
  assert.equal(fadeOut[1], 0, 'old chain ramps to 0');
  assert.ok(fadeOut[2] - ctx().currentTime >= 1 && fadeOut[2] - ctx().currentTime <= 2);
  let st = amb.getState();
  assert.equal(st.kind, 'ocean');
  assert.equal(st.fading, true);
  const oceanOut = ctx().nodes.slice(mark).find((n) => n.kind === 'gain' && n.gain.calls.some((c) => c[0] === 'linear'));
  assert.ok(oceanOut.gain.calls.find((c) => c[0] === 'linear')[1] > 0);

  clock.advance(2500);
  st = amb.getState();
  assert.equal(st.fading, false);
  assert.equal(st.playing, true);
  const rainChain = ctx().nodes.slice(mark0, mark); // 雨聲鏈＋這段期間的雨滴
  assert.ok(rainChain.length > 5);
  for (const n of rainChain) {
    assert.equal(n.alive, false, `${n.kind} still connected`);
    if (n instanceof FakeScheduled) assert.ok(n.stopAt != null, 'source stopped');
  }
  // 存活的只有 master、unlock 靜音 buffer 已釋放、ocean 鏈
  const alive = ctx().aliveNodes();
  assert.ok(alive.every((n) => ctx().nodes.indexOf(n) >= mark || n.connections.includes(ctx().destination)));
});

test('start with the same kind is a no-op; start("off") / start("none") stop', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  amb.start('white');
  const count = ctx().nodes.length;
  amb.start('white');
  assert.equal(ctx().nodes.length, count);
  amb.start('none');
  assert.equal(amb.getState().playing, false);
  clock.advance(3000);
  assert.equal(amb.getState().fading, false);
  amb.start('white');
  amb.start('off');
  clock.advance(3000);
  assert.equal(ctx().aliveNodes().length, 1, 'only the master gain remains');
  assert.deepEqual(amb.start('thunder'), { ok: false, error: 'bad-kind' });
});

// ---------------------------------------------------------------
// 音量
// ---------------------------------------------------------------
test('setVolume clamps to 0–1, is smoothed with setTargetAtTime and capped', async () => {
  const { amb, ctx } = setup();
  await amb.unlock();
  const master = ctx().nodes.find((n) => n.connections.includes(ctx().destination) && n.kind === 'gain');
  assert.equal(amb.setVolume(5), 1);
  let last = master.gain.calls.filter((c) => c[0] === 'target').pop();
  assert.ok(Math.abs(last[1] - Ambient.MAX_OUTPUT) < 1e-9, 'never above the cap');
  assert.ok(last[3] > 0 && last[3] <= 0.2, 'smooth time constant');
  assert.equal(amb.setVolume(-1), 0);
  last = master.gain.calls.filter((c) => c[0] === 'target').pop();
  assert.equal(last[1], 0);
  assert.equal(amb.setVolume('0.5'), 0.5);
  assert.equal(amb.setVolume(NaN), Ambient.DEFAULT_VOLUME);
  assert.equal(amb.getState().volume, Ambient.DEFAULT_VOLUME);
  assert.ok(master.gain.calls.every((c) => c[0] !== 'set' || c[1] <= Ambient.MAX_OUTPUT));
});

// ---------------------------------------------------------------
// 延長播放
// ---------------------------------------------------------------
test('scheduleTail only accepts 5 / 10 / 20 minutes', async () => {
  const { amb } = setup();
  await amb.unlock();
  amb.start('rain');
  for (const bad of [0, 1, 7, 15, 30, -5, 'x', null, undefined, NaN]) {
    assert.deepEqual(amb.scheduleTail(bad), { ok: false, error: 'bad-minutes' }, String(bad));
  }
  for (const ok of [5, 10, 20]) assert.equal(amb.scheduleTail(ok).ok, true);
  assert.equal(amb.getState().tail.minutes, 20);
});

test('tail keeps playing until the deadline, then fades out slowly and stops', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  amb.start('ocean');
  const r = amb.scheduleTail(5);
  assert.deepEqual(r, { ok: true, minutes: 5, endsAt: clock.now() + 5 * 60000 });
  clock.advance(5 * 60000 - 1000);
  assert.equal(amb.getState().playing, true);
  assert.equal(amb.getState().fading, false);
  clock.advance(2000);
  let st = amb.getState();
  assert.equal(st.playing, false);
  assert.equal(st.fading, true);
  assert.equal(st.tail, null);
  // 預設淡出 20–30 秒
  clock.advance(19000);
  assert.equal(amb.getState().fading, true);
  clock.advance(12000);
  st = amb.getState();
  assert.equal(st.fading, false);
  assert.equal(st.kind, 'off');
  assert.equal(ctx().aliveNodes().length, 1);
  assert.equal(clock.pending(), 0, 'no timers left');
});

test('custom tail fade, cancelTail and stop() cancel the tail', async () => {
  const { amb, clock } = setup();
  await amb.unlock();
  amb.start('white');
  amb.scheduleTail(10, { fadeSeconds: 5 });
  assert.equal(amb.cancelTail(), true);
  clock.advance(30 * 60000);
  assert.equal(amb.getState().playing, true, 'cancelled tail never fires');

  amb.scheduleTail(10, { fadeSeconds: 5 });
  clock.advance(10 * 60000 + 100);
  assert.equal(amb.getState().fading, true);
  clock.advance(6000);
  assert.equal(amb.getState().fading, false);

  amb.start('rain');
  amb.scheduleTail(5);
  amb.stop({ fadeSeconds: 1 });
  assert.equal(amb.getState().tail, null);
  clock.advance(2000);
  assert.equal(amb.getState().playing, false);
  assert.equal(amb.getState().fading, false);
  amb.start('rain');
  clock.advance(6 * 60000);
  assert.equal(amb.getState().playing, true, 'old tail did not stop the new sound');
});

test('fadeOutAndStop starts fading immediately; 0 seconds stops at once', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  amb.start('rain');
  amb.fadeOutAndStop(3);
  assert.equal(amb.getState().playing, false);
  assert.equal(amb.getState().fading, true);
  clock.advance(3500);
  assert.equal(amb.getState().fading, false);
  amb.start('ocean');
  amb.fadeOutAndStop(0);
  assert.equal(amb.getState().fading, false);
  assert.equal(ctx().aliveNodes().length, 1);
});

// ---------------------------------------------------------------
// 節點不洩漏
// ---------------------------------------------------------------
test('20 minutes of rain drops does not accumulate live nodes or timers', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  amb.start('rain');
  clock.advance(60000);
  const createdAt1m = ctx().nodes.length;
  const samples = [];
  for (let i = 0; i < 20 * 60; i++) {
    clock.advance(1000);
    if (i % 30 === 0) samples.push({ alive: ctx().aliveNodes().length, live: amb._liveNodeCount(), timers: clock.pending() });
  }
  const drops = ctx().nodes.slice(createdAt1m).filter((n) => n.kind === 'buffersource').length;
  assert.ok(drops > 1000, `drops were scheduled (${drops})`);
  const baseline = samples[0];
  const maxAlive = Math.max(...samples.map((s) => s.alive));
  const maxTimers = Math.max(...samples.map((s) => s.timers));
  // 雨幕鏈固定節點 + 至多 8 組雨滴（每組 3 個節點）
  assert.ok(maxAlive <= baseline.alive + 8 * 3, `alive ${maxAlive} vs baseline ${baseline.alive}`);
  assert.ok(maxTimers <= 1 + 8 + 2, `timers ${maxTimers}`);
  const last = samples[samples.length - 1];
  assert.ok(last.alive <= baseline.alive + 8 * 3);
  // 每個雨滴 source 都有 stop 時間，結束的都已 disconnect
  for (const n of ctx().nodes.slice(createdAt1m)) {
    if (n.kind === 'buffersource') assert.ok(n.stopAt != null);
    if (n.ended) assert.equal(n.alive, false);
  }
  amb.stop();
  clock.advance(3000);
  assert.equal(ctx().aliveNodes().length, 1);
  assert.equal(clock.pending(), 0);
});

test('20 minutes of ocean drift creates no new nodes', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  amb.start('ocean');
  clock.advance(5000);
  const n = ctx().nodes.length;
  const alive = ctx().aliveNodes().length;
  clock.advance(20 * 60000);
  assert.equal(ctx().nodes.length, n);
  assert.equal(ctx().aliveNodes().length, alive);
  const oscs = ctx().nodes.filter((x) => x.kind === 'oscillator');
  assert.ok(oscs.every((o) => o.frequency.calls.some((c) => c[0] === 'target')), 'LFO frequencies drift');
  assert.ok(clock.pending() <= 2);
});

test('rapid switching many times leaves only the current chain alive', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  const kinds = ['rain', 'ocean', 'white'];
  for (let i = 0; i < 60; i++) { amb.start(kinds[i % 3]); clock.advance(300); }
  clock.advance(3000);
  amb.start('white');
  amb.stop({ fadeSeconds: 0 });
  assert.equal(ctx().aliveNodes().length, 1);
  assert.equal(clock.pending(), 0);
});

// ---------------------------------------------------------------
// 不支援 / destroy / 通知
// ---------------------------------------------------------------
test('without AudioContext everything is a safe no-op', async () => {
  const amb = Ambient.createAmbient({ AudioContext: null, setTimer: () => { throw new Error('no timers'); } });
  assert.equal(amb.isSupported(), false);
  assert.deepEqual(await amb.unlock(), { ok: false, error: 'unsupported' });
  assert.deepEqual(amb.start('rain'), { ok: false, error: 'unsupported' });
  assert.equal(amb.scheduleTail(5).ok, false);
  amb.setVolume(0.2);
  amb.stop();
  amb.fadeOutAndStop(1);
  amb.cancelTail();
  amb.destroy();
  assert.equal(amb.getState().contextState, 'none');
  assert.equal(amb.getState().playing, false);
});

test('webkitAudioContext is used when AudioContext is missing', () => {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'webkitAudioContext');
  const Fake = makeFakeContextClass();
  globalThis.webkitAudioContext = Fake;
  try {
    const amb = Ambient.createAmbient({});
    assert.equal(amb.isSupported(), !!(globalThis.AudioContext || Fake));
  } finally {
    if (!had) delete globalThis.webkitAudioContext;
  }
  assert.equal(Fake.instances.length, 0, 'creating the controller does not create a context');
});

test('destroy() stops everything, closes the context and clears timers', async () => {
  const { amb, ctx, clock } = setup();
  await amb.unlock();
  amb.start('rain');
  amb.scheduleTail(20);
  clock.advance(5000);
  amb.destroy();
  assert.equal(ctx().closeCalls, 1);
  assert.equal(ctx().state, 'closed');
  assert.equal(ctx().aliveNodes().length, 0);
  assert.equal(clock.pending(), 0);
  const st = amb.getState();
  assert.equal(st.contextState, 'none');
  assert.equal(st.playing, false);
  assert.equal(st.tail, null);
  assert.deepEqual(amb.start('rain'), { ok: false, error: 'locked' }, 'needs a new gesture after destroy');
});

test('onChange reports state transitions and can unsubscribe', async () => {
  const { amb, clock } = setup();
  const seen = [];
  const off = amb.onChange((s) => seen.push(`${s.kind}:${s.playing}:${s.fading}`));
  await amb.unlock();
  amb.start('rain');
  amb.stop({ fadeSeconds: 1 });
  clock.advance(2000);
  assert.ok(seen.includes('rain:true:false'));
  assert.ok(seen.includes('off:false:true'));
  assert.equal(seen[seen.length - 1], 'off:false:false');
  off();
  const n = seen.length;
  amb.start('white');
  assert.equal(seen.length, n);
  assert.equal(amb.onStateChange, amb.onChange);
});

// ---------------------------------------------------------------
// 雜訊產生
// ---------------------------------------------------------------
test('loop buffers are seamless (tail cross-faded into the head) and peak-limited', () => {
  const n = 4000, fade = 400;
  for (const fill of [Ambient.fillWhite, Ambient.fillPink, Ambient.fillBrown]) {
    const raw = fill(new Float32Array(n + fade), seededRandom(7));
    const out = Ambient.makeLoopSamples(n, fade, fill, seededRandom(7));
    assert.equal(out.length, n);
    let peak = 0;
    for (const v of out) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); }
    assert.ok(Math.abs(peak - 0.9) < 1e-6, 'normalized to 0.9');
    const k = out[n - 1] / raw[n - 1];
    // 循環接縫：out[n-1] 是 raw[n-1]，out[0] 是 raw[n]（連續的下一個樣本）
    assert.ok(Math.abs(out[0] - raw[n] * k) < 1e-5, 'wrap point continues the raw sequence');
    // 交叉淡化結束處接回原始序列
    assert.ok(Math.abs(out[fade] - raw[fade] * k) < 1e-5);
  }
});

test('pink and brown noise are softer (less high-frequency energy) than white', () => {
  const n = 20000;
  const diffEnergy = (a) => { let d = 0, e = 0; for (let i = 1; i < a.length; i++) { d += (a[i] - a[i - 1]) ** 2; e += a[i] ** 2; } return d / e; };
  const w = diffEnergy(Ambient.fillWhite(new Float32Array(n), seededRandom(1)));
  const p = diffEnergy(Ambient.fillPink(new Float32Array(n), seededRandom(1)));
  const b = diffEnergy(Ambient.fillBrown(new Float32Array(n), seededRandom(1)));
  assert.ok(p < w && b < p, `${w} ${p} ${b}`);
});

// ---------------------------------------------------------------
// 設定儲存
// ---------------------------------------------------------------
test('ambient settings: defaults never play, values are cleaned', () => {
  const mem = Storage.createMemoryStorage();
  const store = Storage.createStore({ storage: mem });
  assert.deepEqual(store.getAmbientSettings(), { ambientKind: 'off', ambientVolume: 0.35, ambientTail: 0 });
  assert.deepEqual(store.saveAmbientSettings({ ambientKind: 'rain', ambientVolume: '0.8', ambientTail: '10' }),
    { ambientKind: 'rain', ambientVolume: 0.8, ambientTail: 10 });
  assert.deepEqual(store.saveAmbientSettings({ ambientKind: 'thunder', ambientVolume: 9, ambientTail: 7 }),
    { ambientKind: 'off', ambientVolume: 1, ambientTail: 0 });
  assert.deepEqual(store.saveAmbientSettings({ ambientVolume: -1, ambientTail: true }).ambientVolume, 0);
  mem.setItem('bsm.ambient', '{bad json');
  assert.deepEqual(store.getAmbientSettings(), Storage.DEFAULT_AMBIENT);
  mem.setItem('bsm.ambient', JSON.stringify({ ambientKind: 'ocean', ambientVolume: null, ambientTail: 20 }));
  assert.deepEqual(store.getAmbientSettings(), { ambientKind: 'ocean', ambientVolume: 0.35, ambientTail: 20 });
  assert.ok(Object.keys(mem._dump()).every((k) => k.startsWith('bsm.')));
  // 原本的 settings 結構不變
  assert.ok(!('ambientKind' in store.getSettings()));
});

// ---------------------------------------------------------------
// 靜態掃描
// ---------------------------------------------------------------
test('ambient.js uses no audio files, no network and no dynamic imports', () => {
  const js = read('js/ambient.js');
  const banned = [/fetch\s*\(/, /XMLHttpRequest/, /new\s+Audio\s*\(/, /<audio/i, /\.(mp3|wav|ogg|m4a)\b/i,
    /import\s*\(/, /https?:\/\//, /\.audioWorklet|AudioWorkletNode/, /createConstantSource/, /createMediaElementSource/, /\.innerHTML/];
  for (const re of banned) assert.ok(!re.test(js), `ambient.js matches ${re}`);
  assert.match(js, /^\(function \(root, factory\)/m, 'UMD');
  assert.match(js, /root\.BSMAmbient = factory\(\)/);
  assert.match(js, /webkitAudioContext/);
});

test('index.html: no <audio>, no media-src, CSP unchanged, ambient.js loads before app.js', () => {
  const html = read('index.html');
  assert.ok(!/<audio/i.test(html));
  assert.ok(!/media-src/i.test(html));
  assert.ok(!/\.(mp3|wav|ogg|m4a)\b/i.test(html));
  const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/);
  assert.equal(m[1], CSP);
  const a = html.indexOf('src="js/ambient.js"');
  const s = html.indexOf('src="js/speech.js"');
  const app = html.indexOf('src="js/app.js"');
  assert.ok(a > s && a < app);
  for (const id of ['ambient-panel', 'ambient-kind', 'ambient-volume', 'ambient-volume-value', 'ambient-tail', 'btn-ambient', 'ambient-hint', 'ambient-unsupported']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  assert.match(html, /id="ambient-volume"[^>]*min="0" max="1" step="0.05" value="0.35"/);
  assert.match(html, /<option value="off" selected>/);
  assert.match(html, /<option value="0" selected>/);
});

test('ambient i18n keys exist in both languages (incl. every kind)', () => {
  const keys = ['ambient.summary', 'ambient.kindLabel', 'ambient.volume', 'ambient.tailLabel', 'ambient.tail.none',
    'ambient.tail.minutes', 'ambient.tailHint', 'ambient.play', 'ambient.stop', 'ambient.hint', 'ambient.unsupported',
    'status.ambientOn', 'status.ambientOff', 'status.ambientFaded', 'status.ambientTail', 'status.ambientEnding',
    'status.ambientPickFirst', 'status.ambientFailed'];
  for (const k of Storage.AMBIENT_KINDS) keys.push('ambient.kind.' + k);
  for (const lang of I18n.LANGS) for (const k of keys) assert.ok(I18n.has(k, lang), `${lang} ${k}`);
  assert.match(I18n.t('ambient.hint', null, 'zh-TW'), /iPhone.*點一下.*鎖定螢幕/);
  assert.match(I18n.t('ambient.hint', null, 'en'), /iPhone.*tap.*Locking the screen/);
});

// app.js：只在 click 處理程式中 unlock（使用者手勢）
function fnBody(js, name) {
  const i = js.indexOf(`function ${name}(`);
  assert.ok(i > 0, name);
  let depth = 0;
  for (let j = js.indexOf('{', i); j < js.length; j++) {
    if (js[j] === '{') depth++;
    else if (js[j] === '}' && --depth === 0) return { start: i, end: j, body: js.slice(i, j + 1) };
  }
  throw new Error('unbalanced ' + name);
}
const isComment = (js, i) => /\/\/|^\s*\*/.test(js.slice(js.lastIndexOf('\n', i) + 1, i));
const refsOf = (js, name) => [...js.matchAll(new RegExp(`\\b${name}\\b`, 'g'))].map((m) => m.index).filter((i) => !isComment(js, i));

test('app.js only unlocks audio from click handlers (btn-ambient / btn-play)', () => {
  const js = read('js/app.js');
  const unlocks = refsOf(js, 'unlock');
  assert.ok(unlocks.length >= 1);
  const gesture = fnBody(js, 'startAmbientFromGesture');
  for (const i of unlocks) {
    assert.ok(i > gesture.start && i < gesture.end, 'unlock() is only called inside startAmbientFromGesture');
  }
  // startAmbientFromGesture ← onAmbientButton / ambientWithStory
  const callers = { onAmbientButton: fnBody(js, 'onAmbientButton'), ambientWithStory: fnBody(js, 'ambientWithStory') };
  for (const i of refsOf(js, 'startAmbientFromGesture')) {
    if (i === gesture.start + 'function '.length) continue;
    assert.ok(Object.values(callers).some((c) => i > c.start && i < c.end), 'called only from gesture handlers');
  }
  // ambientWithStory ← playStory 內；playStory、onAmbientButton 只綁在 click
  const play = fnBody(js, 'playStory');
  for (const i of refsOf(js, 'ambientWithStory')) {
    if (i === callers.ambientWithStory.start + 'function '.length) continue;
    assert.ok(i > play.start && i < play.end);
  }
  for (const [name, re] of [['playStory', /el\.play\.addEventListener\('click', playStory\)/], ['onAmbientButton', /el\.ambientBtn\.addEventListener\('click', onAmbientButton\)/]]) {
    assert.match(js, re);
    const uses = refsOf(js, name).filter((i) => !js.startsWith('function ', i - 'function '.length));
    assert.equal(uses.length, 1, `${name} is only used as a click handler`);
  }
  // 頁面載入時不會自動出聲：啟動區不呼叫 start / unlock
  const startup = js.slice(js.indexOf('// ---------- 啟動 ----------'), js.indexOf('// ---------- 事件 ----------'));
  assert.ok(!/ambient\.(start|unlock)\(/.test(startup));
});

test('app.js: unsupported → controls disabled with a notice; pagehide destroys; story end fades or schedules a tail', () => {
  const js = read('js/app.js');
  const ui = fnBody(js, 'updateAmbientUi').body;
  for (const ctl of ['ambientBtn', 'ambientKind', 'ambientVolume', 'ambientTail']) {
    assert.match(ui, new RegExp(`el\\.${ctl}\\.disabled = !ambientOk`));
  }
  assert.match(ui, /el\.ambientUnsupported\.hidden = ambientOk/);
  assert.match(js, /addEventListener\('pagehide', function \(\) \{[^}]*ambient\.destroy\(\)/);
  const after = fnBody(js, 'ambientAfterStory').body;
  assert.match(after, /scheduleTail\(tail\)/);
  assert.match(after, /fadeOutAndStop\(AMBIENT_END_FADE\)/);
  const m = js.match(/var AMBIENT_END_FADE = (\d+(?:\.\d+)?)/);
  assert.ok(Number(m[1]) >= 3 && Number(m[1]) <= 5);
  // 只有故事念完（不是試聽、不是使用者按停止）才處理
  assert.match(js, /reason === 'ended'\) \{\s*setStatus\(t\('status\.ended'\)\);\s*if \(state\.storyReading\) ambientAfterStory\(\);/);
  // 再播故事時取消延長
  assert.match(fnBody(js, 'ambientWithStory').body, /ambient\.cancelTail\(\)/);
});
