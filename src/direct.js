// A line straight from one player's browser to the other's (WebRTC), so that a move need not travel by way of the game
// server, which may be far away. The server only introduces the two. Where a network does not allow it, or once it stops
// working, everything goes through the server as before.
const STUN = [{ urls: 'stun:stun.l.google.com:19302' }]; // tells each browser its own address on the internet
const STUCK = 48 * 1024; // so many bytes waiting to be sent: the line is not working

export class Direct {
  // tell(m): to the other one, through the server; hear(text): something came straight from the other one
  constructor(tell, hear) { this.tell = tell; this.hear = hear; this.ice = []; }
  get ready() { return this.line?.readyState === 'open'; }
  open() {
    const pc = this.pc = new RTCPeerConnection({ iceServers: STUN });
    pc.onicecandidate = (e) => { if (e.candidate) this.tell({ ice: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.drop(); };
    pc.ondatachannel = (e) => this.use(e.channel);
  }
  use(line) { this.line = line; line.onmessage = (e) => this.hear(e.data); line.onclose = () => { this.line = null; }; }
  async call() {
    if (typeof RTCPeerConnection === 'undefined') return;
    try { this.open(); this.use(this.pc.createDataChannel('game')); await this.pc.setLocalDescription(); this.tell({ sdp: this.pc.localDescription.toJSON() }); } catch { this.drop(); }
  }
  async answer(m) {
    if (m.off) { this.close(); return; }
    if (this.closed || typeof RTCPeerConnection === 'undefined') return;
    try {
      if (m.sdp) {
        if (!this.pc) this.open(); const pc = this.pc; await pc.setRemoteDescription(m.sdp); this.met = true;
        for (const c of this.ice.splice(0)) await pc.addIceCandidate(c).catch(() => {});
        if (m.sdp.type === 'offer') { await pc.setLocalDescription(); this.tell({ sdp: pc.localDescription.toJSON() }); }
      } else if (m.ice) { if (this.met) await this.pc.addIceCandidate(m.ice).catch(() => {}); else this.ice.push(m.ice); }
    } catch { if (!this.closed) this.drop(); }
  }
  // -> whether it is on its way
  send(text) {
    if (!this.ready) return false;
    if (this.line.bufferedAmount > STUCK) { this.drop(); return false; }
    try { this.line.send(text); return true; } catch { return false; }
  }
  drop() { this.tell({ off: true }); this.close(); }
  close() { this.closed = true; this.line = null; this.pc?.close(); }
}

// Both ways keep the order, but when one takes over from the other they can overtake each other: puts the numbered
// messages back in order, and goes on without those that were lost with a broken line
export class InOrder {
  constructor(give, patience = 300) { this.give = give; this.patience = patience; this.next = 1; this.early = new Map(); this.timer = null; }
  take(m) {
    if (!Number.isInteger(m.n)) { this.give(m); return; }
    if (m.n < this.next || this.early.size > 600) return;
    this.early.set(m.n, m); this.flush();
  }
  flush() {
    while (this.early.has(this.next)) { const m = this.early.get(this.next); this.early.delete(this.next++); this.give(m); clearTimeout(this.timer); this.timer = null; }
    if (this.early.size && !this.timer) this.timer = setTimeout(() => { this.timer = null; if (this.early.size) { this.next = Math.min(...this.early.keys()); this.flush(); } }, this.patience);
  }
  stop() { clearTimeout(this.timer); this.early.clear(); }
}
