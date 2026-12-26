// Talking. Sound goes straight from player to player; the game connection only sets the calls up.
import { iceServers } from './net.js';
import { set } from './settings.js';
export const canTalk = !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection);
export class Voice {
  // hub: the room. changed: called when someone starts or stops talking
  constructor(hub, changed) { this.hub = hub; this.changed = changed; this.calls = new Map(); this.mic = null; this.to = 0; this.muted = new Set(); this.talking = new Map(); }
  get on() { return !!this.mic; }
  async enable() { if (this.mic) return true; if (!canTalk) return false; this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (this.dead) { this.close(); return false; } this.meet(); return true; }
  // Reaches everyone in the room who is not on a call with us yet, latecomers too.
  meet() { if (this.mic) for (const id of this.hub.people.keys()) if (id !== this.hub.id) this.call(id); }
  // Lets go of the microphone completely, so the phone's recording light goes off. Others can still be heard.
  release() { this.speak(0); for (const c of this.calls.values()) if (c.track) { c.pc.getTransceivers()[0]?.sender.replaceTrack(null).catch(() => {}); c.track.stop(); c.track = null; } this.mic?.getTracks().forEach(t => t.stop()); this.mic = null; }
  // channel: 0 nobody, 1 my team, 2 everyone
  speak(channel) { if (!this.mic) channel = 0; if (channel === this.to) return; this.to = channel; this.gate(); this.hub.emit('talk', { c: channel }); this.changed(); }
  gate() { const mine = this.hub.people.get(this.hub.id)?.team; for (const [id, c] of this.calls) if (c.track) c.track.enabled = this.to === 2 || (this.to === 1 && this.hub.people.get(id)?.team === mine); }
  // Of two players the lower number always places the call, so two calls never cross.
  call(id) { if (id === this.hub.id || this.calls.has(id) && this.calls.get(id).live) { this.fill(id); return; } if (this.hub.id < id) this.offer(id); else this.hub.emit('vs', { k: 'please' }, id); }
  pc(id) {
    this.calls.get(id)?.pc.close(); const pc = new RTCPeerConnection({ iceServers: iceServers() }), c = { pc, ice: [], track: null, live: true, el: null }; this.calls.set(id, c);
    pc.onicecandidate = e => { if (e.candidate) this.hub.emit('vs', { k: 'ice', c: e.candidate.toJSON() }, id); };
    pc.ontrack = e => { const a = c.el = new Audio(); a.autoplay = true; a.srcObject = new MediaStream([e.track]); a.volume = set.voiceVol; a.muted = this.muted.has(id); a.play().catch(() => {}); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { c.live = false; if (this.mic) setTimeout(() => { if (this.calls.get(id) === c && !this.dead) this.call(id); }, 1500); } }; return c;
  }
  fill(id) { const c = this.calls.get(id), s = c?.pc.getTransceivers()[0]?.sender; if (!s || !this.mic || c.track) return; c.track = this.mic.getAudioTracks()[0].clone(); s.replaceTrack(c.track).catch(() => {}); this.gate(); }
  async offer(id) { const c = this.pc(id); c.pc.addTransceiver('audio', { direction: 'sendrecv' }); this.fill(id); await c.pc.setLocalDescription(); this.hub.emit('vs', { k: 'offer', s: c.pc.localDescription.sdp }, id); }
  async signal(id, d) {
    if (!window.RTCPeerConnection || this.dead) return; try {
      if (d.k === 'please') { if (this.calls.get(id)?.live) return; await this.offer(id); }
      else if (d.k === 'offer') { const c = this.pc(id); await c.pc.setRemoteDescription({ type: 'offer', sdp: d.s }); const t = c.pc.getTransceivers()[0]; if (t) t.direction = 'sendrecv'; this.fill(id); await c.pc.setLocalDescription(); this.hub.emit('vs', { k: 'answer', s: c.pc.localDescription.sdp }, id); for (const i of c.ice.splice(0)) await c.pc.addIceCandidate(i); }
      else if (d.k === 'answer') { const c = this.calls.get(id); if (!c) return; await c.pc.setRemoteDescription({ type: 'answer', sdp: d.s }); for (const i of c.ice.splice(0)) await c.pc.addIceCandidate(i); }
      else if (d.k === 'ice') { const c = this.calls.get(id); if (!c) return; if (c.pc.remoteDescription) await c.pc.addIceCandidate(d.c); else c.ice.push(d.c); }
    } catch (e) { console.warn('Voice:', e.message); }
  }
  heard(id, d) { const c = d.c | 0, p = this.hub.people.get(id), mine = this.hub.people.get(this.hub.id)?.team; if (!c || (c === 1 && p?.team !== mine)) this.talking.delete(id); else this.talking.set(id, c); this.changed(); }
  mute(id, v) { v ? this.muted.add(id) : this.muted.delete(id); const c = this.calls.get(id); if (c?.el) c.el.muted = v; }
  volume(v) { for (const c of this.calls.values()) if (c.el) c.el.volume = v; }
  left(id) { const c = this.calls.get(id); if (c) { c.track?.stop(); c.pc.close(); this.calls.delete(id); } this.talking.delete(id); this.changed(); }
  close() { this.dead = true; for (const id of [...this.calls.keys()]) { const c = this.calls.get(id); c.track?.stop(); c.pc.close(); } this.calls.clear(); this.talking.clear(); this.mic?.getTracks().forEach(t => t.stop()); this.mic = null; }
}
