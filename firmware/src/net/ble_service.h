// NimBLE GATT service (UUIDs in docs/PROTOCOL.md): cmd (write), state (read / notify on change, max 1 Hz),
// info (read). Advertising follows the radio policy: on / off, every bleIntervalS (100 ms during a panel wake),
// flags + 128-bit service UUID only (no status), name in the scan response. The state characteristic notifies
// only while a client is connected and subscribed: the tank transmits nothing else on its own.
#pragma once

#include <cstddef>
#include <cstdint>
#include <string>

namespace aq {

class Controller;

namespace ble {

void begin(const std::string &deviceName, Controller &ctl);
/**
 * Advertising wanted by the radio policy, applied in loop(). fast = 100 ms (panel wake), else intervalS (1..10).
 * lowTx: BLE TX power -6 dBm, else +3 dBm.
 */
void setAdvertising(bool on, bool fast, int intervalS, bool lowTx);
bool advertising();
/**
 * Main loop: run queued cmd writes through the controller (outside the BLE host task),
 * refresh info, notify the state to subscribed clients when it changed (max 1 Hz). Takes the lock itself.
 */
void loop(uint64_t nowMs);
size_t connectedCount();

} // namespace ble
} // namespace aq
