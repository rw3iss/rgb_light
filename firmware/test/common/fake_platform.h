// Test double for aq::Platform: fixed-offset time zone, records calls.
#pragma once

#include "core/controller.h"
#include "core/timeutil.h"

#include <string>

struct FakePlatform : aq::Platform {
	int64_t clock = 0;
	std::string tz = "UTC0";
	std::string ssid, pass;
	int reboots = 0;
	int forgets = 0;

	void setClock(int64_t epochUtc) override { clock = epochUtc; }
	void applyTimezone(const std::string &t) override { tz = t; }
	int32_t localTod(int64_t epochUtc) override {
		int32_t off = 0;
		aq::parsePosixTzOffset(tz.c_str(), off);
		return aq::todFromEpoch(epochUtc, off);
	}
	void setWifi(const std::string &s, const std::string &p) override {
		ssid = s;
		pass = p;
	}
	void forgetWifi() override { forgets++; }
	void requestReboot() override { reboots++; }
};
