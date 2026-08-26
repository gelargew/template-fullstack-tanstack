import { createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server'

// Side effect only: installs the in-process oRPC client on `globalThis` so that
// queries prefetched in route loaders skip HTTP entirely. Must come before the
// handler is created.
import '@/lib/orpc/server-client'

export default {
  fetch: createStartHandler(defaultStreamHandler),
}
