// HTTP REST API (port 80), WebSocket /ws and the built-in setup page. See docs/PROTOCOL.md.
#pragma once

#include <cstddef>
#include <cstdint>

namespace aq {

class Controller;

namespace web {

void begin(Controller &ctl);
/** Main loop: per-client state pushes (default 5 Hz), event broadcast, client cleanup. Holds the lock. */
void loop(uint64_t nowMs);
/** Send a {"type":"event"} message to every client. */
void broadcastEvent(const char *event, const char *detail);
size_t clientCount();

} // namespace web
} // namespace aq
