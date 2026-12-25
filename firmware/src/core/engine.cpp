// C++ port of app/shared/src/engine.ts — keep the two in step (see test/test_vectors).
#include "engine.h"

#include <algorithm>
#include <cmath>

namespace aq {

namespace {

constexpr double TWO_PI = 6.283185307179586;

double frac(double x) { return x - std::floor(x); }

/** sin(2*pi*x) with the phase reduced first. */
double sinTurns(double x) { return std::sin(TWO_PI * frac(x)); }

/** JavaScript ToUint32 (x >>> 0) for finite doubles. */
uint32_t toUint32(double x) {
	if (!std::isfinite(x)) return 0;
	double t = std::trunc(x);
	double m = std::fmod(t, 4294967296.0);
	if (m < 0) m += 4294967296.0;
	return (uint32_t)m;
}

/** JavaScript `%` on doubles. */
double jsMod(double a, double b) { return std::fmod(a, b); }

/** JavaScript Math.round for the non-negative values used here. */
double jsRound(double x) { return std::floor(x + 0.5); }

double luma(const Color &c) { return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }

} // namespace

// ---------------------------------------------------------------- small math
double clamp01(double v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
double smoothstep01(double f) { return f * f * (3 - 2 * f); }
double smoothstep(double e0, double e1, double x) { return smoothstep01(clamp01((x - e0) / (e1 - e0))); }

uint32_t hash32(uint32_t x) {
	x = (x ^ 61u) ^ (x >> 16);
	x = x * 9u;
	x = x ^ (x >> 4);
	x = x * 0x27d4eb2du;
	x = x ^ (x >> 15);
	return x;
}

double rand01(uint32_t seed, uint32_t a, uint32_t b) {
	const uint32_t h1 = hash32(seed ^ ((a + 1u) * 0x9e3779b1u));
	const uint32_t h2 = hash32(h1 ^ ((b + 1u) * 0x85ebca77u));
	return h2 / 4294967296.0;
}

Color lerpColor(const Color &a, const Color &b, double f) {
	return makeColor(a.r + (b.r - a.r) * f, a.g + (b.g - a.g) * f, a.b + (b.b - a.b) * f, a.w + (b.w - a.w) * f,
	                 a.ww + (b.ww - a.ww) * f);
}

Color scaleColor(const Color &c, double k) {
	return makeColor(c.r * k, c.g * k, c.b * k, c.w * k, c.ww * k);
}

bool colorEq(const Color &a, const Color &b, double eps) {
	return std::fabs(a.r - b.r) < eps && std::fabs(a.g - b.g) < eps && std::fabs(a.b - b.b) < eps &&
	       std::fabs(a.w - b.w) < eps && std::fabs(a.ww - b.ww) < eps;
}

// ---------------------------------------------------------------- schedule sampling
Color sampleTimeline(const std::vector<Keyframe> &keys, double tod) {
	if (keys.empty()) return Color{};
	if (keys.size() == 1) return scaleColor(keys[0].c, keys[0].i);
	tod = jsMod(jsMod(tod, DAY) + DAY, DAY);
	size_t i0 = keys.size() - 1; // before the first key -> last key of the previous day
	for (size_t k = 0; k < keys.size(); k++) {
		if (keys[k].t <= tod) i0 = k;
		else break;
	}
	const Keyframe &k0 = keys[i0];
	const Keyframe &k1 = keys[(i0 + 1) % keys.size()];
	int32_t span = (k1.t - k0.t + DAY) % DAY;
	if (span == 0) span = DAY;
	double f = jsMod(tod - k0.t + DAY, DAY) / span;
	if (k0.ease == Ease::Step) f = 0;
	else if (k0.ease == Ease::Smooth) f = smoothstep01(f);
	const Color c = lerpColor(k0.c, k1.c, f);
	const double i = k0.i + ((double)k1.i - k0.i) * f;
	return scaleColor(c, i);
}

double windowWeight(const EffectWindow &win, double tod) {
	if (win.from == win.to) return 1;
	const int32_t len = (win.to - win.from + DAY) % DAY;
	const double pos = jsMod(jsMod(tod - win.from, DAY) + DAY, DAY);
	if (pos >= len) return 0;
	const double fade = std::min(win.fadeS, len / 2.0);
	if (fade <= 0) return 1;
	return std::min(1.0, std::min(pos / fade, (len - pos) / fade));
}

// ---------------------------------------------------------------- effects
EffectMod effectMod(const EffectParams &e, double tSec, int strip, double L) {
	EffectMod m;
	if (e.type == EffectType::None || L <= 0) return m;
	const double phi = rand01(e.seed, (uint32_t)strip);
	const double tau = tSec * e.speed;
	const double outer = std::max(0.5, e.outerPeriodS);
	const double inner = std::max(0.05, e.innerPeriodS);
	const double O = 0.5 + 0.5 * sinTurns(tau / outer + phi);
	const double I = (sinTurns(tau / inner + 3.1 * phi) + 0.5 * sinTurns(tau / (inner * 0.618) + 5.7 * phi) +
	                  0.25 * sinTurns(tau / (inner * 0.382) + 7.3 * phi)) /
	                 1.75;
	const double od = e.outerDepth;
	const double id = e.innerDepth;
	switch (e.type) {
	case EffectType::Shimmer:
		m.bright = 1 - L * (0.6 * od * (1 - O) + 0.4 * id * (0.5 + 0.5 * I));
		m.hue = L * e.hueVar * 0.08 * I;
		m.white = 0;
		return m;
	case EffectType::Caustics:
		m.bright = 1 + L * (0.35 * id * I * (0.6 + 0.4 * O) - 0.15 * od * (1 - O));
		m.hue = L * e.hueVar * 0.05 * sinTurns(tau / (inner * 2.3) + phi);
		m.white = 0;
		return m;
	case EffectType::Clouds: {
		const double cover =
		    smoothstep(0.45, 0.95, 0.65 * O + 0.35 * (0.5 + 0.5 * sinTurns(tau / (outer * 0.37) + 2.3 * phi)));
		m.bright = 1 - L * (0.7 * od * cover + 0.1 * id * (0.5 + 0.5 * I));
		m.hue = L * e.hueVar * 0.03 * cover;
		m.white = 0;
		return m;
	}
	case EffectType::Storm: {
		const double base = 1 - L * 0.6 * od * (0.5 + 0.5 * O);
		// lightning: one chance per inner period, same instant on every strip
		const double slot = std::floor(tau / inner);
		double flash = 0;
		if (rand01(e.seed, 1000, toUint32(slot)) < 0.15 * L) {
			const double start = rand01(e.seed, 2000, toUint32(slot)) * inner * 0.8;
			const double local = tau - slot * inner - start;
			if (local >= 0 && local < 0.25) {
				const double k = 1 - local / 0.25;
				flash = k * k;
			}
		}
		m.bright = base;
		m.hue = L * e.hueVar * 0.04 * I;
		m.white = id * flash * std::min(1.0, L * 2);
		return m;
	}
	case EffectType::Breathe:
		m.bright = 1 - L * 0.8 * od * (1 - O);
		m.hue = 0;
		m.white = 0;
		return m;
	case EffectType::HueDrift:
		m.bright = 1 - L * 0.1 * id * (0.5 + 0.5 * I);
		m.hue = L * e.hueVar * 0.5 * (O - 0.5) + L * id * 0.03 * I;
		m.white = 0;
		return m;
	case EffectType::Twinkle: {
		const double slotLen = std::max(0.05, inner / 4);
		const double slot = std::floor(tau / slotLen);
		const double r = rand01(e.seed, (uint32_t)strip, toUint32(slot));
		const double spark = r > 1 - 0.35 * L ? 1 - frac(tau / slotLen) : 0;
		m.bright = 1 - L * 0.25 * od * (1 - O) + id * 0.6 * spark;
		m.hue = e.hueVar * 0.1 * (rand01(e.seed, (uint32_t)(strip + 100), toUint32(slot)) - 0.5) * 2 * spark;
		m.white = 0;
		return m;
	}
	default:
		return m;
	}
}

EffectMod combineMods(const EffectMod &a, const EffectMod &b) {
	EffectMod m;
	m.bright = a.bright * b.bright;
	m.hue = a.hue + b.hue;
	m.white = 1 - (1 - a.white) * (1 - b.white);
	return m;
}

Color applyMod(const Color &c, const EffectMod &m) {
	double r = c.r, g = c.g, b = c.b;
	if (m.hue != 0) {
		const double th = TWO_PI * frac(m.hue);
		const double cosA = std::cos(th);
		const double sinA = std::sin(th);
		const double k = (1 - cosA) / 3;
		const double s = std::sqrt(1.0 / 3) * sinA;
		const double d = cosA + k;
		const double nr = r * d + g * (k - s) + b * (k + s);
		const double ng = r * (k + s) + g * d + b * (k - s);
		const double nb = r * (k - s) + g * (k + s) + b * d;
		r = nr;
		g = ng;
		b = nb;
	}
	const double br = std::max(0.0, m.bright);
	const double wx = clamp01(m.white);
	auto f = [&](double x) { return clamp01(clamp01(x * br) + wx); };
	return makeColor(f(r), f(g), f(b), f(c.w), clamp01(c.ww * br));
}

EffectMod scheduleMod(const std::vector<EffectWindow> &windows, double tod, double tSec, int strip, double globalLevel) {
	EffectMod m;
	for (const EffectWindow &w : windows) {
		if (!w.strips.empty() && std::find(w.strips.begin(), w.strips.end(), strip) == w.strips.end()) continue;
		const double wt = windowWeight(w, tod);
		if (wt <= 0) continue;
		m = combineMods(m, effectMod(w.effect, tSec, strip, clamp01(w.effect.level * wt * globalLevel)));
	}
	return m;
}

// ---------------------------------------------------------------- strip channel mapping
int toChannels(StripType type, const Color &c, double out[5]) {
	const double ww = c.ww;
	switch (type) {
	case StripType::White:
		out[0] = clamp01(c.w + ww + luma(c));
		return 1;
	case StripType::Rgb:
		out[0] = clamp01(c.r + c.w + ww);
		out[1] = clamp01(c.g + c.w + 0.75 * ww);
		out[2] = clamp01(c.b + c.w + 0.45 * ww);
		return 3;
	case StripType::Rgbw:
		out[0] = clamp01(c.r);
		out[1] = clamp01(c.g);
		out[2] = clamp01(c.b);
		out[3] = clamp01(c.w + ww);
		return 4;
	case StripType::Rgbww:
		out[0] = clamp01(c.r);
		out[1] = clamp01(c.g);
		out[2] = clamp01(c.b);
		out[3] = clamp01(c.w);
		out[4] = clamp01(ww);
		return 5;
	}
	return 0;
}

double channelVf(StripType type, int k) { return type != StripType::White && k == 0 ? VF_RED : VF_WGB; }

double driveGain(double v, double vf) {
	const double g = (v - vf) / (NOMINAL_STRIP_V - vf);
	return g > 0 ? g : 0;
}

double colorCompFactor(double vRed, double vChan) {
	const double gc = driveGain(vChan, VF_WGB);
	if (gc <= 0) return 1;
	const double f = driveGain(vRed, VF_RED) / gc;
	return f < 1 ? f : 1;
}

void computeOutputs(const DeviceConfig &cfg, const Color *rendered, int renderedCount, double master, double maxTempC,
                    int channelCount, OutputResult &out, const double *moduleV, int moduleVCount) {
	out.duties.resize(cfg.strips.size());
	double watts = 0;
	const bool comp = cfg.drive.colorComp;
	auto chanV = [&](const StripConfig &s, int k) -> double {
		if (!moduleV || k >= (int)s.channels.size() || s.channels[k] < 0) return NAN;
		const int m = s.channels[k] / 16;
		return m < moduleVCount ? moduleV[m] : NAN;
	};
	for (size_t i = 0; i < cfg.strips.size(); i++) {
		const StripConfig &s = cfg.strips[i];
		std::vector<double> &d = out.duties[i];
		d.clear();
		if (!s.enabled) continue;
		const Color c = (s.id >= 0 && s.id < renderedCount) ? rendered[s.id] : Color{};
		double chs[5];
		const int n = toChannels(s.type, scaleColor(c, clamp01(master)), chs);
		const double vRed = s.type != StripType::White ? chanV(s, 0) : NAN;
		for (int k = 0; k < n; k++) {
			double v = std::pow(chs[k], (double)cfg.gamma) * clamp01(s.maxDuty);
			const double amps = k < (int)s.fullCurrentA.size() ? s.fullCurrentA[k] : 0.0;
			const double vk = chanV(s, k);
			if (std::isnan(vk)) {
				watts += v * amps * cfg.supplyV;
			} else {
				if (comp && k > 0 && !std::isnan(vRed)) v *= colorCompFactor(vRed, vk);
				watts += v * amps * driveGain(vk, channelVf(s.type, k)) * vk;
			}
			d.push_back(v);
		}
	}
	double scale = cfg.powerBudgetW > 0 && watts > cfg.powerBudgetW ? cfg.powerBudgetW / watts : 1;
	if (!std::isnan(maxTempC)) scale = std::min(scale, clamp01(1 - (maxTempC - cfg.thermalDerateC) / 15));
	out.pwm.assign(channelCount > 0 ? channelCount : 0, 0);
	for (size_t i = 0; i < cfg.strips.size(); i++) {
		const StripConfig &s = cfg.strips[i];
		std::vector<double> &d = out.duties[i];
		for (size_t k = 0; k < d.size(); k++) {
			d[k] *= scale;
			if (k < s.channels.size()) {
				const int ch = s.channels[k];
				if (ch >= 0 && ch < channelCount) out.pwm[ch] = (uint16_t)jsRound(d[k] * 4095);
			}
		}
	}
	out.powerW = watts * scale;
	out.limitScale = scale;
}

// ---------------------------------------------------------------- engine
void Engine::patch(const StatePatch &p, double nowMs) {
	EngineState &st = state;
	if (p.hasPower && p.power != st.power) {
		st.power = p.power;
		hasFadeOverride_ = true;
		fadeOverrideMs_ = POWER_FADE_MS;
	}
	if (p.hasMaster) st.master = clamp01(p.master);
	if (p.hasEffectsEnabled) st.effectsEnabled = p.effectsEnabled;
	if (p.hasEffectsLevel) st.effectsLevel = clamp01(p.effectsLevel);
	if (p.hasStaticEffect) st.staticEffect = p.staticEffect;
	if (p.hasStatic) {
		for (const StaticStrip &s : p.statics) {
			auto it = std::find_if(st.statics.begin(), st.statics.end(),
			                       [&](const StaticStrip &x) { return x.strip == s.strip; });
			if (it != st.statics.end()) *it = s;
			else st.statics.push_back(s);
		}
		if (!p.hasMode && st.mode != Mode::Off) {
			st.mode = Mode::Static;
			st.hasPreview = false;
		}
		hasFadeOverride_ = true;
		fadeOverrideMs_ = STATIC_FADE_MS;
	}
	if (p.hasMode && p.mode != Mode::Preview) {
		st.mode = p.mode;
		st.hasPreview = false;
		hasFadeOverride_ = true;
		fadeOverrideMs_ = STATIC_FADE_MS;
	}
	if (p.hasPreview) {
		if (p.previewNull) {
			if (st.hasPreview) st.mode = st.preview.prevMode;
			st.hasPreview = false;
		} else {
			const Mode prevMode = st.hasPreview ? st.preview.prevMode : st.mode;
			st.preview.req = p.preview;
			st.preview.simTod = p.preview.tod;
			st.preview.startedMs = nowMs;
			st.preview.prevMode = prevMode;
			st.hasPreview = true;
			st.mode = Mode::Preview;
		}
		hasFadeOverride_ = true;
		fadeOverrideMs_ = PREVIEW_FADE_MS;
	}
}

double Engine::activeTod(double tod) const {
	return state.mode == Mode::Preview && state.hasPreview ? state.preview.simTod : tod;
}

void Engine::tick(double tod, double nowMs) {
	lastTod_ = tod;
	nowMs_ = nowMs;
	EngineState &st = state;
	if (st.hasPreview) {
		const double timeout = (st.preview.req.timeoutS != 0 ? st.preview.req.timeoutS : 600) * 1000;
		if (nowMs - st.preview.startedMs > timeout) {
			StatePatch p;
			p.hasPreview = true;
			p.previewNull = true;
			patch(p, nowMs);
		}
	}
	const Schedule &sched = *schedule_;
	double dur = st.mode == Mode::Schedule  ? (double)sched.transitionMs
	             : st.mode == Mode::Preview ? PREVIEW_FADE_MS
	                                        : STATIC_FADE_MS;
	if (hasFadeOverride_) {
		dur = fadeOverrideMs_;
		hasFadeOverride_ = false;
	}
	for (int s = 0; s < MAX_STRIPS; s++) {
		Color t;
		if (!st.power || st.mode == Mode::Off) {
			t = Color{};
		} else if (st.mode == Mode::Static) {
			auto it = std::find_if(st.statics.begin(), st.statics.end(), [&](const StaticStrip &x) { return x.strip == s; });
			t = it != st.statics.end() ? scaleColor(it->c, it->i) : Color{};
		} else {
			auto it = std::find_if(sched.timelines.begin(), sched.timelines.end(),
			                       [&](const StripTimeline &x) { return x.strip == s; });
			t = it != sched.timelines.end() ? sampleTimeline(it->keys, activeTod(tod)) : Color{};
		}
		targets[s] = t;
		Slew &sl = slews_[s];
		const Color &currentTo = sl.active ? sl.to : base[s];
		if (!colorEq(currentTo, t)) {
			sl.active = true;
			sl.from = base[s];
			sl.to = t;
			sl.elapsedMs = 0;
			sl.durMs = std::max(1.0, dur);
		}
	}
}

void Engine::frame(double dtMs, double tSec) {
	EngineState &st = state;
	if (st.hasPreview) st.preview.simTod = jsMod(st.preview.simTod + (dtMs / 1000) * st.preview.req.speed, DAY);
	for (int s = 0; s < MAX_STRIPS; s++) {
		Slew &sl = slews_[s];
		if (sl.active) {
			sl.elapsedMs += dtMs;
			const double f = std::min(1.0, sl.elapsedMs / sl.durMs);
			base[s] = lerpColor(sl.from, sl.to, smoothstep01(f));
			if (f >= 1) sl.active = false;
		}
		EffectMod m;
		if (st.power && st.effectsEnabled && st.mode != Mode::Off) {
			if (st.mode == Mode::Static) {
				m = effectMod(st.staticEffect, tSec, s, clamp01(st.staticEffect.level * st.effectsLevel));
			} else {
				m = scheduleMod(schedule_->effects, activeTod(lastTod_), tSec, s, st.effectsLevel);
			}
		}
		rendered[s] = applyMod(base[s], m);
	}
}

void Engine::outputs(double maxTempC, int channelCount, OutputResult &out, const double *moduleV,
                     int moduleVCount) const {
	computeOutputs(*cfg_, rendered.data(), MAX_STRIPS, state.master, maxTempC, channelCount, out, moduleV, moduleVCount);
}

// ---------------------------------------------------------------- previews / defaults
Color previewAt(const Schedule &schedule, int strip, double tod, double tSec, double effectsLevel) {
	auto it = std::find_if(schedule.timelines.begin(), schedule.timelines.end(),
	                       [&](const StripTimeline &x) { return x.strip == strip; });
	const Color base = it != schedule.timelines.end() ? sampleTimeline(it->keys, tod) : Color{};
	return applyMod(base, scheduleMod(schedule.effects, tod, tSec, strip, effectsLevel));
}

double estimateChannelCurrentA(double lengthIn, double ledsPerIn, double mAPerGroup) {
	const double leds = jsRound(lengthIn * ledsPerIn);
	return (std::ceil(leds / 3) * mAPerGroup) / 1000;
}

StripConfig makeStrip(int id, const char *name, StripType type, int firstChannel, double lengthIn, double ledsPerIn) {
	StripConfig s;
	s.id = id;
	s.name = name;
	s.type = type;
	s.enabled = true;
	const int n = stripChannelCount(type);
	if (type == StripType::White) s.channels = {firstChannel + 3};
	else
		for (int k = 0; k < n; k++) s.channels.push_back(firstChannel + k);
	const double a = estimateChannelCurrentA(lengthIn, ledsPerIn);
	s.lengthIn = (float)lengthIn;
	s.ledsPerIn = (float)ledsPerIn;
	s.fullCurrentA.assign(s.channels.size(), (float)a);
	s.maxDuty = 1;
	s.position = id;
	return s;
}

DeviceConfig defaultConfig(const char *name) {
	DeviceConfig c;
	c.name = name;
	c.strips = {
	    makeStrip(0, "White", StripType::White, 0, 48, 1),
	    makeStrip(1, "RGB", StripType::Rgb, 4, 48, 1),
	    makeStrip(2, "RGBW front", StripType::Rgbw, 8, 48, 2),
	    makeStrip(3, "RGBW back", StripType::Rgbw, 12, 48, 2),
	};
	c.tickMs = 1000;
	c.frameHz = 50;
	c.gamma = 2.2f;
	c.pwmHz = 1500;
	c.i2cHz = 400000;
	c.supplyV = 12;
	c.powerBudgetW = 0;
	c.thermalDerateC = 70;
	c.tz = "UTC0";
	c.ntpServer = "pool.ntp.org";
	return c;
}

EffectParams effectNone() { return EffectParams{}; }

namespace {

constexpr int32_t hm(int hh, int mm = 0) { return hh * 3600 + mm * 60; }

Keyframe key(int32_t t, double r, double g, double b, double w, double i) {
	Keyframe k;
	k.t = t;
	k.c = makeColor(r, g, b, w, 0);
	k.i = (float)i;
	k.ease = Ease::Smooth;
	return k;
}

std::vector<Keyframe> rgbwKeys(double blueBias) {
	return {
	    key(hm(0), 0, 0.02, 0.15 * blueBias, 0, 0.2), key(hm(7), 0.6, 0.2, 0.3, 0, 0.3),
	    key(hm(9), 0.4, 0.5, 0.9, 0.5, 0.8),          key(hm(12), 0.3, 0.5, 1.0, 1.0, 1.0),
	    key(hm(16), 0.3, 0.5, 1.0, 0.9, 0.95),        key(hm(19), 0.8, 0.3, 0.6, 0.2, 0.5),
	    key(hm(21), 0, 0.02, 0.15 * blueBias, 0, 0.2),
	};
}

EffectParams effect(EffectType type, double level, double hueVar, double speed, double outerP, double innerP,
                    double outerD, double innerD, uint32_t seed) {
	EffectParams e;
	e.type = type;
	e.level = level;
	e.hueVar = hueVar;
	e.speed = speed;
	e.outerPeriodS = outerP;
	e.innerPeriodS = innerP;
	e.outerDepth = outerD;
	e.innerDepth = innerD;
	e.seed = seed;
	return e;
}

} // namespace

/** Built-in day cycle: night moonlight -> sunrise -> reef day -> sunset -> moonlight. */
Schedule defaultSchedule() {
	auto night = [](int32_t t) { return key(t, 0.0, 0.02, 0.12, 0, 0.25); };
	const std::vector<Keyframe> rgb = {
	    night(hm(0)),
	    key(hm(6, 30), 0.0, 0.0, 0.1, 0, 0.3),
	    key(hm(7, 15), 1.0, 0.35, 0.05, 0, 0.6),
	    key(hm(8, 30), 1.0, 0.75, 0.45, 0, 0.9),
	    key(hm(12), 0.75, 0.85, 1.0, 0, 1.0),
	    key(hm(17, 30), 1.0, 0.7, 0.4, 0, 0.9),
	    key(hm(19), 1.0, 0.25, 0.08, 0, 0.6),
	    key(hm(20), 0.2, 0.05, 0.4, 0, 0.35),
	    night(hm(21)),
	};
	const std::vector<Keyframe> white = {
	    key(hm(0), 0, 0, 0, 0, 0),    key(hm(8), 0, 0, 0, 0, 0),  key(hm(10), 0, 0, 0, 1, 0.8),
	    key(hm(15), 0, 0, 0, 1, 0.8), key(hm(17), 0, 0, 0, 0, 0),
	};
	Schedule s;
	s.version = 1;
	s.name = "Reef day";
	s.transitionMs = 2000;
	s.timelines = {{0, white}, {1, rgb}, {2, rgbwKeys(1)}, {3, rgbwKeys(1.4)}};
	EffectWindow day;
	day.from = hm(10);
	day.to = hm(16);
	day.fadeS = 1800;
	day.effect = effect(EffectType::Caustics, 0.5, 0.2, 1, 45, 3, 0.4, 0.6, 7);
	EffectWindow night2;
	night2.from = hm(21);
	night2.to = hm(6);
	night2.fadeS = 900;
	night2.effect = effect(EffectType::Shimmer, 0.4, 0.1, 1, 90, 6, 0.5, 0.4, 3);
	s.effects = {day, night2};
	return s;
}

} // namespace aq
