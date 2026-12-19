#include "storage.h"

#include <LittleFS.h>

namespace aq {
namespace storage {

bool begin() { return LittleFS.begin(true /* format on first boot */); }

bool read(const char *path, std::string &out) {
	File f = LittleFS.open(path, "r");
	if (!f) return false;
	out.resize(f.size());
	const size_t n = f.read((uint8_t *)out.data(), out.size());
	f.close();
	out.resize(n);
	return n > 0;
}

bool write(const char *path, const std::string &data) {
	const String tmp = String(path) + ".tmp";
	File f = LittleFS.open(tmp, "w");
	if (!f) return false;
	const size_t n = f.write((const uint8_t *)data.data(), data.size());
	f.close();
	if (n != data.size()) {
		LittleFS.remove(tmp);
		return false;
	}
	return LittleFS.rename(tmp, path);
}

} // namespace storage
} // namespace aq
