/**
 * WebRTC Peer Connection helper tuned for Qatar & Gulf networks (Ooredoo / Vodafone QA, stc, Zain, du, Etisalat)
 * Features:
 * - Multi-region STUN pool (Google, Cloudflare, Twilio) + TURN TCP/TLS fallback
 * - Opus in-band FEC + DTX + 20ms packetization for smooth packet-loss recovery
 * - Adaptive video degradationPreference='maintain-framerate' so calls never freeze
 * - Selectable call profiles: 'gulf-smooth' | 'saver' | 'hd'
 */

export type CallQualityProfile = 'gulf-smooth' | 'saver' | 'hd';

export interface CallProfileConfig {
  id: CallQualityProfile;
  label: string;
  description: string;
  maxAudioKbps: number;
  maxVideoKbps: number;
  width: number;
  height: number;
  frameRate: number;
  degradationPreference: RTCDegradationPreference;
}

export const CALL_PROFILES: Record<CallQualityProfile, CallProfileConfig> = {
  'gulf-smooth': {
    id: 'gulf-smooth',
    label: 'Gulf Smooth Auto',
    description: 'Qatar & GCC optimized · Opus FEC + steady framerate',
    maxAudioKbps: 32,
    maxVideoKbps: 1200,
    width: 960,
    height: 540,
    frameRate: 30,
    degradationPreference: 'maintain-framerate',
  },
  saver: {
    id: 'saver',
    label: 'Low Bandwidth Saver',
    description: 'Best for weak 4G/roaming · crystal voice priority',
    maxAudioKbps: 20,
    maxVideoKbps: 420,
    width: 640,
    height: 360,
    frameRate: 20,
    degradationPreference: 'maintain-framerate',
  },
  hd: {
    id: 'hd',
    label: 'HD Studio',
    description: 'Fiber / 5G · sharp 720p video & wide audio',
    maxAudioKbps: 48,
    maxVideoKbps: 2400,
    width: 1280,
    height: 720,
    frameRate: 30,
    degradationPreference: 'balanced',
  },
};

export function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: import.meta.env.VITE_STUN_URL || 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];
  const turnUrl = import.meta.env.VITE_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USER || '',
      credential: import.meta.env.VITE_TURN_CREDENTIAL || '',
    });
  }
  return servers;
}

/**
 * Enhances Opus SDP parameters for smoother Gulf mobile/international calling:
 * enables in-band FEC (forward error correction), DTX (saves data on silence),
 * adaptive max average bitrate, and low 20ms packet delay.
 */
export function optimizeOpusSdp(sdp: string, profile: CallQualityProfile = 'gulf-smooth'): string {
  const cfg = CALL_PROFILES[profile];
  const maxBitrateBps = cfg.maxAudioKbps * 1000;
  const opusMatch = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);
  if (!opusMatch) return sdp;
  const pt = opusMatch[1];
  const fmtpRegex = new RegExp(`a=fmtp:${pt} (.*)`, 'i');
  const tunedParams = `minptime=10;ptime=20;useinbandfec=1;usedtx=1;cbr=0;maxaveragebitrate=${maxBitrateBps};stereo=0`;
  if (fmtpRegex.test(sdp)) {
    return sdp.replace(fmtpRegex, `a=fmtp:${pt} $1;${tunedParams}`);
  }
  return sdp.replace(
    new RegExp(`a=rtpmap:${pt} opus/48000/2`, 'i'),
    `a=rtpmap:${pt} opus/48000/2\r\na=fmtp:${pt} ${tunedParams}`
  );
}

export class CallMediaSession {
  public pc: RTCPeerConnection | null = null;
  public localStream: MediaStream | null = null;
  public remoteStream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  async acquireMedia(
    kind: 'voice' | 'video' | 'group',
    facingMode: 'user' | 'environment' = 'user',
    profile: CallQualityProfile = 'gulf-smooth'
  ): Promise<MediaStream | null> {
    if (!navigator.mediaDevices?.getUserMedia) return null;
    const cfg = CALL_PROFILES[profile];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
        video:
          kind === 'voice'
            ? false
            : {
                facingMode,
                width: { ideal: cfg.width, max: 1280 },
                height: { ideal: cfg.height, max: 720 },
                frameRate: { ideal: cfg.frameRate, max: 30 },
              },
      });
      this.localStream = stream;
      return stream;
    } catch {
      return null;
    }
  }

  createPeerConnection(
    onIceCandidate: (candidate: RTCIceCandidateInit) => void,
    onRemoteTrack: (stream: MediaStream) => void,
    profile: CallQualityProfile = 'gulf-smooth'
  ): RTCPeerConnection {
    const pc = new RTCPeerConnection({
      iceServers: getIceServers(),
      iceCandidatePoolSize: 4,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    this.pc = pc;
    this.remoteStream = new MediaStream();

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
      this.applyQualityProfile(profile).catch(() => {});
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) onIceCandidate(e.candidate.toJSON());
    };

    pc.ontrack = (e) => {
      e.streams[0]?.getTracks().forEach((t) => this.remoteStream?.addTrack(t));
      if (this.remoteStream) onRemoteTrack(this.remoteStream);
    };

    return pc;
  }

  async applyQualityProfile(profile: CallQualityProfile): Promise<void> {
    if (!this.pc) return;
    const cfg = CALL_PROFILES[profile];
    for (const sender of this.pc.getSenders()) {
      if (!sender.track) continue;
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        if (sender.track.kind === 'video') {
          params.degradationPreference = cfg.degradationPreference;
          params.encodings[0].maxBitrate = cfg.maxVideoKbps * 1000;
          params.encodings[0].maxFramerate = cfg.frameRate;
        } else if (sender.track.kind === 'audio') {
          params.encodings[0].maxBitrate = cfg.maxAudioKbps * 1000;
        }
        await sender.setParameters(params);
      } catch {
        // Ignore browser-specific parameter constraints
      }
    }
  }

  async startScreenShare(): Promise<MediaStream | null> {
    if (!navigator.mediaDevices?.getDisplayMedia) return null;
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const videoTrack = screen.getVideoTracks()[0];
      if (this.pc && videoTrack) {
        const sender = this.pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(videoTrack);
      }
      return screen;
    } catch {
      return null;
    }
  }

  setMuted(muted: boolean): void {
    this.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }

  setCameraOff(off: boolean): void {
    this.localStream?.getVideoTracks().forEach((t) => {
      t.enabled = !off;
    });
  }

  startLocalRecording(): boolean {
    if (!this.localStream || typeof MediaRecorder === 'undefined') return false;
    try {
      this.recordedChunks = [];
      this.recorder = new MediaRecorder(this.localStream);
      this.recorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.recordedChunks.push(e.data);
      };
      this.recorder.start(1000);
      return true;
    } catch {
      return false;
    }
  }

  stopLocalRecording(): Blob | null {
    if (!this.recorder) return null;
    try {
      this.recorder.stop();
    } catch {
      // Ignore already stopped
    }
    this.recorder = null;
    if (this.recordedChunks.length === 0) return null;
    return new Blob(this.recordedChunks, { type: 'video/webm' });
  }

  dispose(): void {
    this.stopLocalRecording();
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.remoteStream?.getTracks().forEach((t) => t.stop());
    this.pc?.close();
    this.localStream = null;
    this.remoteStream = null;
    this.pc = null;
  }
}
