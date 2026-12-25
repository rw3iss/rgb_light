// AquaLight lighting engine — C++ port of app/shared/src/engine.ts (reference).
// Keep this file in step with engine.ts; test/test_vectors replays the shared vectors.
#pragma once

#include "types.h"

#include <array>
#include <cstdint>
#include <vector>

namespace aq {

constexpr double STATIC_FADE_MS = 800;
constexpr double POWER_FADE_MS = 1500;
constexpr double PREVIEW_FADE_MS = 250;

// ---------------------------------------------------------------- small math
double clamp01(double v);
double smoothstep01(double f);
double smoothstep(double e0, double e1, double x);
uint32_t hash32(uint32_t x);
double rand01(uint32_t seed, uint32_t a, uint32_t b = 0);

Color lerpColor(const Color &a, const Color &b, double f);
Color scaleColor(const Color &c, double k);
bool colorEq(const Color &a, const Color &b, double eps = 1e-6);

// ---------------------------------------------------------------- schedule sampling
Color sampleTimeline(const std::vector<Keyframe> &keys, double tod);
double windowWeight(const EffectWindow &win, double tod);

// ---------------------------------------------------------------- effects
struct EffectMod {
	double bright = 1;
	double hue = 0;   // turns
	double white = 0; // 0..1
};

EffectMod effectMod(const EffectParams &e, double tSec, int strip, double L);
EffectMod combineMods(const EffectMod &a, const EffectMod &b);
Color applyMod(const Color &c, const EffectMod &m);
EffectMod scheduleMod(const std::vector<EffectWindow> &windows, double tod, double tSec, int strip, double globalLevel);

// ---------------------------------------------------------------- outputs
/** Map a color to a strip's physical channels; returns the channel count (out has room for 5). */
int toChannels(StripType type, const Color &c, double out[5]);

struct OutputResult {
	std::vector<std::vector<double>> duties; // per cfg.strips entry
	std::vector<uint16_t> pwm;               // per global channel
	double powerW = 0;
	double limitScale = 1;
};

// drive voltage model (driver rev F); see engine.ts
constexpr double NOMINAL_STRIP_V = 12;
constexpr double VF_RED = 6;
constexpr double VF_WGB = 9;
double channelVf(StripType type, int k);
double driveGain(double v, double vf);
double colorCompFactor(double vRed, double vChan);

/**
 * maxTempC: hottest driver board, NaN = unknown.
 * moduleV: measured strip voltage per module (moduleVCount entries), NaN / nullptr = fixed supply (rev E).
 */
void computeOutputs(const DeviceConfig &cfg, const Color *rendered, int renderedCount, double master, double maxTempC,
                    int channelCount, OutputResult &out, const double *moduleV = nullptr, int moduleVCount = 0);

// ---------------------------------------------------------------- engine
struct EngineState {
	bool power = true;
	Mode mode = Mode::Schedule;
	double master = 1;
	bool effectsEnabled = true;
	double effectsLevel = 1;
	std::vector<StaticStrip> statics;
	EffectParams staticEffect;
	bool hasPreview = false;
	PreviewState preview;
};

class Engine {
public:
	EngineState state;
	std::array<Color, MAX_STRIPS> base{};
	std::array<Color, MAX_STRIPS> rendered{};
	std::array<Color, MAX_STRIPS> targets{};

	Engine(const DeviceConfig *cfg, const Schedule *schedule) : cfg_(cfg), schedule_(schedule) {}

	void setSchedule(const Schedule *s) { schedule_ = s; }
	void setConfig(const DeviceConfig *c) { cfg_ = c; }
	const DeviceConfig &config() const { return *cfg_; }
	const Schedule &schedule() const { return *schedule_; }

	void patch(const StatePatch &p, double nowMs);
	void patch(const StatePatch &p) { patch(p, nowMs_); }
	double activeTod(double tod) const;
	void tick(double tod, double nowMs);
	void frame(double dtMs, double tSec);
	void outputs(double maxTempC, int channelCount, OutputResult &out, const double *moduleV = nullptr,
	             int moduleVCount = 0) const;

private:
	struct Slew {
		bool active = false;
		Color from;
		Color to;
		double elapsedMs = 0;
		double durMs = 1;
	};

	const DeviceConfig *cfg_;
	const Schedule *schedule_;
	std::array<Slew, MAX_STRIPS> slews_{};
	double lastTod_ = 0;
	double nowMs_ = 0;
	bool hasFadeOverride_ = false;
	double fadeOverrideMs_ = 0;
};

// ---------------------------------------------------------------- previews / defaults
Color previewAt(const Schedule &schedule, int strip, double tod, double tSec, double effectsLevel = 1);
double estimateChannelCurrentA(double lengthIn, double ledsPerIn, double mAPerGroup = 20);
StripConfig makeStrip(int id, const char *name, StripType type, int firstChannel, double lengthIn = 48, double ledsPerIn = 1);
DeviceConfig defaultConfig(const char *name = "AquaLight");
Schedule defaultSchedule();
EffectParams effectNone();

} // namespace aq
