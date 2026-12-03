# ShieldCall: Real-Time Hinglish Scam & Manipulation Radar

Built for **MLH HackDays LPU** (Best Use of the Google Gemini API).

## The Problem
Digital arrest, fake customs parcel, and bank KYC/OTP scams in India rarely rely on single keywords. Scammers use mixed Hindi-English (Hinglish) speech, fake government authority, artificial urgency, and fear to pressure victims in real time.

## The Solution
**ShieldCall** is a lightweight web application powered by the **Google Gemini API** that listens to live call audio or Hinglish dialogue and detects psychological manipulation tactics in real time.

### Key Features
- **Native Multimodal Audio Analysis:** Captures 6-second browser microphone audio chunks via the MediaRecorder API and sends them directly to Gemini for native audio understanding.
- **Live Audio Waveform & Threat Gauge:** Real-time Web Audio API waveform paired with a 0 to 100% animated scam risk meter.
- **Manipulation Tactic Detection:** Flags specific tricks like Fake Authority, Artificial Urgency, Fear Mongering, and OTP/UPI Fishing with exact evidence from the call.
- **Smart Counter-Questions:** Generates sharp questions the user can ask immediately (with built-in text-to-speech playback) to expose the scammer.
- **1-Click Live Scenarios:** Built-in Digital Arrest, Bank KYC/OTP, and Safe Delivery call demos for instant testing in noisy rooms.

## Tech Stack
- HTML5, CSS3, Vanilla JavaScript
- Google Gemini API (`gemini-2.5-flash` with Structured JSON Output & Native Audio)
- Web Audio API, MediaRecorder API, Web Speech API
- GitHub Pages

## How to Run Locally or Live
1. Open the Live Demo or open `index.html` in any modern browser.
2. Get a free API key from [Google AI Studio](https://aistudio.google.com/).
3. Paste your API key in the top bar (stored locally in your browser, never pushed to GitHub).
4. Click **Start Live Shield** to speak into your mic, or click any **1-Click Live Scenario** button.