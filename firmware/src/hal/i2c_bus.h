// Thin wrapper over Wire for the module bus (SDA GPIO2, SCL GPIO8).
#pragma once

#include <cstddef>
#include <cstdint>

namespace aq {
namespace i2c {

void begin(uint32_t hz);
void setClock(uint32_t hz);
/** True if a device ACKs its address. */
bool probe(uint8_t addr);
/** Write reg + data in one transaction. */
bool write(uint8_t addr, uint8_t reg, const uint8_t *data, size_t len);
bool writeByte(uint8_t addr, uint8_t reg, uint8_t value);
/** Write reg, repeated start, read len bytes. */
bool read(uint8_t addr, uint8_t reg, uint8_t *data, size_t len);

} // namespace i2c
} // namespace aq
