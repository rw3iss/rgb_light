// NimBLE GATT service (UUIDs in docs/PROTOCOL.md): cmd (write), state (read / notify 1 Hz), info (read).
#pragma once

#include <cstddef>
#include <cstdint>
#include <string>

namespace aq {

class Controller;

namespace ble {

void begin(const std::string &deviceName, Controller &ctl);
/**
 * Main loop: run queued cmd writes through the controller (outside the BLE host task),
 * refresh info, notify state at 1 Hz. Takes the lock itself.
 */
void loop(uint64_t nowMs);
size_t connectedCount();

} // namespace ble
} // namespace aq
