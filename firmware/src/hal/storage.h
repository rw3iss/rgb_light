// LittleFS persistence: /config.json, /schedule.json, /state.json (atomic writes).
#pragma once

#include <string>

namespace aq {
namespace storage {

bool begin();
bool read(const char *path, std::string &out);
/** Write to path.tmp, then rename over path. */
bool write(const char *path, const std::string &data);

} // namespace storage
} // namespace aq
