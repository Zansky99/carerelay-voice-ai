// Minimal RFC 6455 WebSocket server (text frames) — zero dependencies.
// Enough for Twilio ConversationRelay: JSON text messages, ping/pong, close.
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export function acceptKey(key) {
  return createHash('sha1').update(key + GUID).digest('base64');
}

export function encodeFrame(payload, opcode = 0x1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload));
  const len = data.length;
  let header;
  if (len < 126) { header = Buffer.from([0x80 | opcode, len]); }
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(len, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([header, data]);
}

/** Parse one frame from buffer; returns {frame, rest} or null if incomplete. Handles client masking + fragmentation flag. */
export function decodeFrame(buffer) {
  if (buffer.length < 2) return null;
  const fin = (buffer[0] & 0x80) !== 0;
  const opcode = buffer[0] & 0x0f;
  const masked = (buffer[1] & 0x80) !== 0;
  let len = buffer[1] & 0x7f;
  let offset = 2;
  if (len === 126) { if (buffer.length < 4) return null; len = buffer.readUInt16BE(2); offset = 4; }
  else if (len === 127) { if (buffer.length < 10) return null; len = Number(buffer.readBigUInt64BE(2)); offset = 10; }
  let mask = null;
  if (masked) { if (buffer.length < offset + 4) return null; mask = buffer.subarray(offset, offset + 4); offset += 4; }
  if (buffer.length < offset + len) return null;
  let payload = Buffer.from(buffer.subarray(offset, offset + len));
  if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
  return { frame: { fin, opcode, payload }, rest: buffer.subarray(offset + len) };
}

export function handleUpgrade(req, socket, onConnection) {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.write('HTTP/1.1 400 Bad Request\r\n\r\n'); socket.destroy(); return; }
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
  let buffer = Buffer.alloc(0);
  let fragments = [];
  const conn = {
    send(text) { if (!socket.destroyed) socket.write(encodeFrame(text)); },
    close() { try { socket.write(encodeFrame('', 0x8)); } catch { /* noop */ } socket.end(); },
    onMessage: null, onClose: null,
  };
  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const parsed = decodeFrame(buffer);
      if (!parsed) break;
      buffer = parsed.rest;
      const { fin, opcode, payload } = parsed.frame;
      if (opcode === 0x9) { socket.write(encodeFrame(payload, 0xA)); continue; } // ping -> pong
      if (opcode === 0x8) { conn.close(); conn.onClose?.(); return; }
      if (opcode === 0x1 || opcode === 0x0) {
        fragments.push(payload);
        if (fin) {
          const msg = Buffer.concat(fragments).toString('utf8');
          fragments = [];
          conn.onMessage?.(msg);
        }
      }
    }
  });
  socket.on('close', () => conn.onClose?.());
  socket.on('error', () => conn.onClose?.());
  onConnection(conn);
}
