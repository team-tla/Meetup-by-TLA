# Meetup by TLA

> **Private by design. Connected by heart.**
> An end-to-end encrypted messaging, voice, and video calling platform featuring a 3D-secure glassmorphism + neumorphism design system.

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Client Applications                          │
│   Web (React + TypeScript + Tailwind + Framer Motion + Three.js)     │
│   Mobile Blueprint (React Native Expo + Reanimated 3 + SQLCipher)    │
└──────────────────┬─────────────────────────────┬─────────────────────┘
                   │ WSS / Socket.IO             │ DTLS-SRTP (P2P/SFU)
                   │ (Encrypted Envelopes)       │ (WebRTC Audio/Video)
┌──────────────────▼───────────────┐   ┌─────────▼─────────────────────┐
│   Zero-Knowledge Relay Server    │   │   STUN / TURN (coturn)        │
│   Node.js + Express + Socket.IO  │   │   Restrictive NAT traversal   │
│   • Presence & typing pub/sub    │   └───────────────────────────────┘
│   • Public key bundle directory  │
│   • Idempotent ciphertext relay  │   Production extensions:
│   • Hashed phone discovery       │   • PostgreSQL (users/metadata)
│   • WebRTC signaling router      │   • Redis (presence & queues)
└──────────────────────────────────┘   • S3-compatible (encrypted blobs)
```

### Why React Native (Expo) for Mobile
Sharing TypeScript domain logic, design tokens, Zustand state slices, and Socket.IO signaling between web and React Native (Expo) cuts duplicated engineering work in half while delivering native 60fps animations via **Reanimated 3**, hardware-backed keys (**iOS Secure Enclave / Android StrongBox Keystore**), **SQLCipher** encrypted offline storage, **expo-haptics**, and **EAS Build** CI/CD.

## End-to-End Encryption Flow

The browser client implements a Signal Protocol-inspired engine in `src/crypto/e2ee.ts` using the native **Web Crypto API** (zero third-party plaintext exposure):

1. **Identity & Pre-Key Generation**: Each device creates an `ECDH P-256` identity keypair and signed pre-key. Private keys stay strictly in client storage; only public JWKs are published to `/api/keys/publish`.
2. **X3DH-style Key Agreement + HKDF Ratchet**: For every message, a fresh `AES-256-GCM` key is derived via `ECDH + HKDF-SHA256` keyed on `(conversationId, ratchetIndex)` so identical plaintexts never share ciphertexts.
3. **Authenticated Envelopes (AAD)**: Ciphertext includes random 96-bit IVs and Additional Authenticated Data bound to `conversationId:ratchetIndex`, rejecting cross-room replay or index tampering.
4. **Encrypted Media**: Binary attachments receive fresh random per-file `AES-256-GCM` keys with SHA-256 key fingerprints.
5. **Safety Numbers**: Deterministic 60-digit symmetric fingerprints (12 groups of 5 digits) computed from sorted identity public keys, rendered as scannable QR codes in **Security Center**.
6. **Encrypted Backups**: Full chat history exports are sealed client-side with `PBKDF2-SHA256` (100,000 iterations) + `AES-256-GCM`.

Run the crypto verification suite directly from the terminal or inside **Security Center → Run checks**:

```bash
npx tsx src/crypto/e2ee.test.ts
```

## Project Structure

```
├── server.ts                          # Express + Socket.IO zero-knowledge relay & WebRTC signaling
├── src/
│   ├── design/tokens.ts               # Spacing, radii, elevation, motion curves, 12 accent themes
│   ├── types/index.ts                 # Strict TypeScript domain models
│   ├── crypto/
│   │   ├── e2ee.ts                    # Real Web Crypto E2EE engine (ECDH, HKDF, AES-GCM, backups)
│   │   └── e2ee.test.ts               # Automated cryptographic round-trip & tamper tests
│   ├── data/seed.ts                   # Seeded contacts, conversations, statuses, calls, devices
│   ├── services/
│   │   ├── staticBackend.ts           # Static client-side store (localStorage + BroadcastChannel)
│   │   ├── socket.ts                  # Optional Socket.IO client (enabled when VITE_API_URL is set)
│   │   └── webrtc.ts                  # RTCPeerConnection wrapper tuned for Qatar & Gulf networks
│   ├── store/useAppStore.ts           # Zustand state store synced with Web Crypto & staticBackend
│   ├── components/
│   │   ├── ui/                        # BrandLogo, Button, Card, Input, Avatar, Bubble, Modal, Toast, Shield3D, PWAInstall
│   │   └── screens/                   # Onboarding, Auth, PendingApproval, AdminConsole, Profile, Chats, MediaViewer, Call, Contact, Status, Calls, Settings, Security, PinLock
│   └── App.tsx                        # Responsive 3-pane workspace + mobile tab navigation
```

## Static HTML Build (GitHub Pages)

Every screen builds into static HTML/CSS/JS inside `dist/` with relative asset paths (`base: './'`), `.nojekyll`, and a `404.html` SPA fallback:

```bash
npm install
npm run build
```

Push to `main` to deploy automatically via `.github/workflows/deploy-pages.yml` (enable **Settings → Pages → Source: GitHub Actions** in your repository).

## Registration & Admin Approval

- Members register using **Full Name**, **Country & Mobile Number** (Qatar default), **Email**, and **Profile Picture** (no OTP required).
- New sign-ups enter the **Pending Approval** queue and unlock automatically across open tabs once approved in the **Admin Console**.
- Administrators can manage users, approvals, roles, and global platform settings, while private chats, media, and encryption keys remain strictly inaccessible.

## Optional Live Relay Server

To connect to a live Node.js + Express + Socket.IO backend instead of static browser persistence, set `VITE_API_URL` and run:

```bash
npm run dev
```

## TURN / coturn Configuration

Set the following environment variables (see `.env.example`) for peer-to-peer WebRTC calls behind symmetric NATs:

```env
VITE_STUN_URL="stun:stun.l.google.com:19302"
VITE_TURN_URL="turn:turn.yourdomain.com:3478"
VITE_TURN_USER="meetup"
VITE_TURN_CREDENTIAL="strong-ephemeral-secret"
```

## Security Notes

- No secrets or private keys are ever committed to source control.
- Structured server logs omit plaintext, message contents, and raw phone numbers.
- Toggle **Privacy shield** in **Settings** to blur conversations when switching tabs or windows, and enable **PIN lock** (default PIN: `2408`).
