// Width and height from a PNG or JPEG buffer, no dependencies.
export function imageSize(buf) {
    try {
        if (buf[0] === 0x89 && buf[1] === 0x50) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
        if (buf[0] === 0xff && buf[1] === 0xd8) {
            let i = 2;
            while (i < buf.length) {
                if (buf[i] !== 0xff) { i += 1; continue; }
                const m = buf[i + 1];
                if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
                i += 2 + buf.readUInt16BE(i + 2);
            }
        }
    } catch { /* fall through */ }
    return { width: null, height: null };
}
