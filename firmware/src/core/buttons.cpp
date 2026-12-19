#include "buttons.h"

namespace aq {

namespace {
struct Combo {
	ButtonId a, b;
	PanelAction action;
};
const Combo COMBOS[] = {
    {BTN_UP, BTN_DOWN, PanelAction::Identify},
    {BTN_POWER, BTN_MODE, PanelAction::RadioWake},
    {BTN_POWER, BTN_DOWN, PanelAction::HotspotOpen},
};
} // namespace

const char *toString(PanelAction a) {
	switch (a) {
	case PanelAction::None: return "none";
	case PanelAction::PowerToggle: return "power";
	case PanelAction::AllOff: return "power-long";
	case PanelAction::ModeCycle: return "mode";
	case PanelAction::EffectsToggle: return "mode-long";
	case PanelAction::MasterUp: return "up";
	case PanelAction::MasterDown: return "down";
	case PanelAction::MasterUpFine: return "up-hold";
	case PanelAction::MasterDownFine: return "down-hold";
	case PanelAction::EffectsUp: return "mode+up";
	case PanelAction::EffectsDown: return "mode+down";
	case PanelAction::Identify: return "identify";
	case PanelAction::WifiReset: return "boot-long";
	case PanelAction::RadioWake: return "radio-wake";
	case PanelAction::HotspotOpen: return "hotspot";
	}
	return "none";
}

int ButtonPanel::update(uint8_t pressedMask, uint32_t nowMs, PanelAction *out, int maxOut) {
	int n = 0;
	auto emit = [&](PanelAction a) {
		if (n < maxOut) out[n++] = a;
	};

	for (int i = 0; i < BTN_COUNT; i++) {
		Button &b = btn_[i];
		const bool raw = (pressedMask >> i) & 1;
		if (raw != b.raw) {
			b.raw = raw;
			b.rawSince = nowMs;
		}
		if (b.raw == b.stable || nowMs - b.rawSince < timing_.debounceMs) continue;
		b.stable = b.raw;
		if (b.stable) { // press edge
			b.pressedAt = nowMs;
			b.nextRepeat = nowMs + timing_.repeatDelayMs;
			b.longFired = false;
			b.consumed = false;
			// MODE held + UP / DOWN: effects level step; MODE's own action is cancelled
			Button &mode = btn_[BTN_MODE];
			if ((i == BTN_UP || i == BTN_DOWN) && mode.stable) {
				b.consumed = true;
				mode.consumed = true;
				emit(i == BTN_UP ? PanelAction::EffectsUp : PanelAction::EffectsDown);
			}
			continue;
		}
		// release edge: short press unless a long / repeat / combo action already used it
		if (b.longFired || b.consumed) continue;
		switch (i) {
		case BTN_POWER: emit(PanelAction::PowerToggle); break;
		case BTN_MODE:
			emit(nowMs - b.pressedAt >= timing_.longMs ? PanelAction::EffectsToggle : PanelAction::ModeCycle);
			break;
		case BTN_UP: emit(PanelAction::MasterUp); break;
		case BTN_DOWN: emit(PanelAction::MasterDown); break;
		default: break; // BOOT short press: no action
		}
	}

	// two-button combos: both pressed -> consume both; held comboMs -> fire once
	if (combo_ >= 0) {
		const Combo &c = COMBOS[combo_];
		if (btn_[c.a].stable && btn_[c.b].stable) {
			if (!comboFired_ && nowMs - comboSince_ >= timing_.comboMs) {
				comboFired_ = true;
				emit(c.action);
			}
		} else if (!btn_[c.a].stable && !btn_[c.b].stable) {
			combo_ = -1;
		}
	}
	if (combo_ < 0) {
		for (int k = 0; k < (int)(sizeof COMBOS / sizeof COMBOS[0]); k++) {
			Button &a = btn_[COMBOS[k].a];
			Button &b = btn_[COMBOS[k].b];
			if (!a.stable || !b.stable || (a.consumed && b.consumed)) continue;
			combo_ = k;
			comboFired_ = false;
			comboSince_ = nowMs;
			a.consumed = true;
			b.consumed = true;
			break;
		}
	}

	// holds
	for (int i = 0; i < BTN_COUNT; i++) {
		Button &b = btn_[i];
		if (!b.stable || b.consumed) continue;
		const uint32_t held = nowMs - b.pressedAt;
		switch (i) {
		case BTN_POWER:
			if (!b.longFired && held >= timing_.longMs) {
				b.longFired = true;
				emit(PanelAction::AllOff);
			}
			break;
		case BTN_UP:
		case BTN_DOWN:
			if ((int32_t)(nowMs - b.nextRepeat) >= 0) {
				b.longFired = true;
				emit(i == BTN_UP ? PanelAction::MasterUpFine : PanelAction::MasterDownFine);
				b.nextRepeat += timing_.repeatMs;
				if ((int32_t)(nowMs - b.nextRepeat) >= 0) b.nextRepeat = nowMs + timing_.repeatMs; // caught up late
			}
			break;
		case BTN_BOOT:
			if (!b.longFired && held >= timing_.bootHoldMs) {
				b.longFired = true;
				emit(PanelAction::WifiReset);
			}
			break;
		default: break;
		}
	}
	return n;
}

} // namespace aq
