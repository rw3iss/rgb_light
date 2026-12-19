// One recursive mutex serializes the controller between the main loop, the AsyncTCP task
// (HTTP / WebSocket), the AsyncUDP task and the NimBLE host task.
#pragma once

#include <freertos/FreeRTOS.h>
#include <freertos/semphr.h>

namespace aq {

class AppLock {
public:
	static void init() {
		if (!mutex_) mutex_ = xSemaphoreCreateRecursiveMutex();
	}
	static void take() { xSemaphoreTakeRecursive(mutex_, portMAX_DELAY); }
	static void give() { xSemaphoreGiveRecursive(mutex_); }

private:
	static inline SemaphoreHandle_t mutex_ = nullptr;
};

/** RAII guard. */
class Locked {
public:
	Locked() { AppLock::take(); }
	~Locked() { AppLock::give(); }
	Locked(const Locked &) = delete;
	Locked &operator=(const Locked &) = delete;
};

} // namespace aq
