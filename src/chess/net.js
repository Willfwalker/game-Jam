// A tiny MQTT 3.1.1 client (QoS 0) for exchanging JSON between browsers.
// Everything is published to every relay that is up, so one can fail without
// ending a game. Messages may arrive twice, late or never.
export const relays = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
]
const MAX_PACKET = 16384
const encoder = new TextEncoder(),
  decoder = new TextDecoder()

function string(value) {
  const bytes = encoder.encode(value)
  return [bytes.length >> 8, bytes.length & 255, ...bytes]
}
export function packet(type, body = []) {
  const size = []
  let n = body.length
  do {
    size.push((n % 128) | (n > 127 ? 128 : 0))
    n = Math.floor(n / 128)
  } while (n)
  return new Uint8Array([type, ...size, ...body])
}
// Relays may split or join packets across WebSocket frames.
export function createParser(receive) {
  let buffer = new Uint8Array(0)
  return (chunk) => {
    const joined = new Uint8Array(buffer.length + chunk.length)
    joined.set(buffer)
    joined.set(chunk, buffer.length)
    buffer = joined
    while (buffer.length > 1) {
      let size = 0,
        at = 1,
        more = true
      while (more && at < 5) {
        if (at >= buffer.length) return
        size += (buffer[at] & 127) * 128 ** (at - 1)
        more = buffer[at++] > 127
      }
      if (more || size > MAX_PACKET) throw new Error('Bad packet')
      if (buffer.length < at + size) return
      receive(buffer[0], buffer.subarray(at, at + size))
      buffer = buffer.slice(at + size)
    }
  }
}

export function createNet({ urls = relays, prefix, Socket = WebSocket }) {
  const topics = new Set()
  const links = urls.map((url) => ({ url, up: false, retry: 1000 }))
  const handlers = new Set()

  const subscribe = (link, topic) => link.socket.send(packet(0x82, [0, 1, ...string(prefix + topic), 0]))
  function connect(link) {
    const socket = new Socket(link.url, 'mqtt')
    socket.binaryType = 'arraybuffer'
    link.socket = socket
    let heard = Date.now(),
      closed = false
    const drop = () => {
      if (closed) return
      closed = true
      clearInterval(timer)
      link.up = false
      socket.onmessage = socket.onopen = null
      try {
        socket.close()
      } catch {
        /* Already closed */
      }
      setTimeout(() => connect(link), link.retry * (0.7 + Math.random() * 0.6))
      link.retry = Math.min(30000, link.retry * 2)
    }
    // Ping often enough to notice a dead connection before the opponent is blamed for it.
    let pinged = 0
    const timer = setInterval(() => {
      const now = Date.now()
      if (pinged > heard && now - pinged > 8000) return drop()
      if (!link.up) {
        if (now - heard > 15000) drop()
      } else if (now - heard > 12000 && pinged <= heard) {
        pinged = now
        socket.send(packet(0xc0))
      }
    }, 3000)
    const parse = createParser((type, body) => {
      if (type >> 4 === 2) {
        if (body[1]) throw new Error('Refused')
        link.up = true
        link.retry = 1000
        for (const topic of topics) subscribe(link, topic)
      } else if (type >> 4 === 3) {
        const end = 2 + body[0] * 256 + body[1]
        const topic = decoder.decode(body.subarray(2, end))
        if (!topic.startsWith(prefix)) return
        let message
        try {
          message = JSON.parse(decoder.decode(body.subarray(end)))
        } catch {
          return
        }
        if (message && typeof message === 'object')
          for (const handler of handlers) handler(topic.slice(prefix.length), message)
      }
    })
    socket.onopen = () => {
      const id = 'c' + Math.random().toString(36).slice(2, 14)
      socket.send(packet(0x10, [...string('MQTT'), 4, 2, 0, 60, ...string(id)]))
    }
    socket.onmessage = (e) => {
      heard = Date.now()
      try {
        parse(new Uint8Array(e.data))
      } catch {
        drop()
      }
    }
    socket.onclose = socket.onerror = drop
  }
  for (const link of links) connect(link)
  return {
    listen(fn) {
      handlers.add(fn)
    },
    subscribe(topic) {
      if (topics.has(topic)) return
      topics.add(topic)
      for (const link of links) if (link.up) subscribe(link, topic)
    },
    unsubscribe(topic) {
      if (!topics.delete(topic)) return
      for (const link of links)
        if (link.up) link.socket.send(packet(0xa2, [0, 2, ...string(prefix + topic)]))
    },
    publish(topic, message) {
      const body = packet(0x30, [...string(prefix + topic), ...encoder.encode(JSON.stringify(message))])
      for (const link of links) if (link.up) link.socket.send(body)
    },
    get online() {
      return links.some((link) => link.up)
    },
  }
}
