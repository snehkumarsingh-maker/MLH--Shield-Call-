const apiKeyInput = document.getElementById("apiKeyInput");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const modelSelect = document.getElementById("modelSelect");
const toggleMicBtn = document.getElementById("toggleMicBtn");
const clearBtn = document.getElementById("clearBtn");
const statusBadge = document.getElementById("statusBadge");
const micHint = document.getElementById("micHint");
const manualInput = document.getElementById("manualInput");
const analyzeTextBtn = document.getElementById("analyzeTextBtn");
const waveformCanvas = document.getElementById("waveform");
const canvasCtx = waveformCanvas.getContext("2d");

const gaugeArc = document.getElementById("gaugeArc");
const riskScoreEl = document.getElementById("riskScore");
const verdictLabelEl = document.getElementById("verdictLabel");
const scamTypeEl = document.getElementById("scamType");
const adviceBoxEl = document.getElementById("adviceBox");
const immediateAdviceEl = document.getElementById("immediateAdvice");
const tacticsListEl = document.getElementById("tacticsList");
const tacticCountEl = document.getElementById("tacticCount");
const questionsListEl = document.getElementById("questionsList");
const transcriptLogEl = document.getElementById("transcriptLog");

const SYSTEM_PROMPT = `You are ShieldCall, an expert real-time Indian cyber-fraud and social engineering analyst.
Analyze the provided call audio or Hinglish/Hindi/English dialogue.
Detect psychological manipulation tactics commonly used in Indian scams: Digital Arrest (fake CBI, Police, Customs, FedEx/DHL parcel), artificial urgency, isolation threats, OTP/UPI/PIN fishing, fake bank KYC suspension, or impersonation.

Respond ONLY with valid JSON in this exact format:
{
  "transcript": "Exact or cleaned transcript of what was spoken",
  "riskScore": 0,
  "verdict": "SAFE" | "SUSPICIOUS" | "HIGH RISK SCAM",
  "scamType": "Short category name like Digital Arrest Scam, OTP Fishing, or Safe Normal Call",
  "tactics": [
    {
      "name": "Tactic Name (e.g. Fake Authority, Artificial Urgency, Fear Mongering, OTP Fishing)",
      "severity": "high" | "medium" | "low",
      "evidence": "Brief quote or explanation in simple English"
    }
  ],
  "counterQuestions": [
    "Sharp, practical question in simple Hinglish/English the user can ask to expose the scammer"
  ],
  "immediateAdvice": "One clear, urgent sentence telling the user what to do right now"
}`;

const SCENARIOS = {
  digital_arrest: {
    label: "Digital Arrest (CBI / Mumbai Customs)",
    text: "Hello, main Inspector Sharma bol raha hun Mumbai Cyber Crime se. Aapke Aadhaar card se ek illegal FedEx parcel Taiwan bheja gaya hai jisme banned drugs aur fake passports mile hain. Aapke khilaf arrest warrant nikal gaya hai. Agar aap abhi Skype video call par nahi aaye aur apna bank account verify nahi karwaya, toh 30 minute mein local police aapko arrest karne ghar pahunch jayegi. Kisi family member ko mat batana, yeh confidential investigation hai."
  },
  otp_scam: {
    label: "Bank KYC / OTP Fishing",
    text: "Sir aapka SBI debit card aur net banking aaj raat 10 baje block ho jayega kyunki aapka KYC update pending hai. Abhi main aapko ek 6 digit verification code bhej raha hun, jaldi se woh OTP bata dijiye aur AnyDesk app download kar lijiye warna aapka account freeze ho jayega."
  },
  safe_call: {
    label: "Normal Courier Delivery",
    text: "Hello bhaiya, Amazon delivery se bol raha hun. Aapka prepaid order aaya hua hai, main main gate ke bahar khada hun. Kya main parcel security guard ke paas rakh dun ya aap neeche aa rahe ho?"
  }
};

let isRecording = false;
let mediaStream = null;
let mediaRecorder = null;
let chunkTimer = null;
let audioContext = null;
let analyser = null;
let animationId = null;

// Load saved API key
const savedKey = localStorage.getItem("shieldcall_gemini_key");
if (savedKey) apiKeyInput.value = savedKey;

saveKeyBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    alert("Please paste your Gemini API key first.");
    return;
  }
  localStorage.setItem("shieldcall_gemini_key", key);
  saveKeyBtn.textContent = "Saved ✓";
  setTimeout(() => (saveKeyBtn.textContent = "Save Key"), 1500);
});

function setStatus(state, text) {
  statusBadge.className = `badge ${state}`;
  statusBadge.textContent = text;
}

function drawIdleWave() {
  canvasCtx.fillStyle = "#020617";
  canvasCtx.fillRect(0, 0, waveformCanvas.width, waveformCanvas.height);
  canvasCtx.strokeStyle = "#1e293b";
  canvasCtx.lineWidth = 2;
  canvasCtx.beginPath();
  canvasCtx.moveTo(0, waveformCanvas.height / 2);
  canvasCtx.lineTo(waveformCanvas.width, waveformCanvas.height / 2);
  canvasCtx.stroke();
}
drawIdleWave();

function drawLiveWave() {
  if (!analyser || !isRecording) return;
  animationId = requestAnimationFrame(drawLiveWave);
  const bufferLength = analyser.fftSize;
  const dataArray = new Uint8Array(bufferLength);
  analyser.getByteTimeDomainData(dataArray);

  canvasCtx.fillStyle = "#020617";
  canvasCtx.fillRect(0, 0, waveformCanvas.width, waveformCanvas.height);
  canvasCtx.lineWidth = 2.5;
  canvasCtx.strokeStyle = "#38bdf8";
  canvasCtx.beginPath();

  const sliceWidth = waveformCanvas.width / bufferLength;
  let x = 0;
  for (let i = 0; i < bufferLength; i++) {
    const v = dataArray[i] / 128.0;
    const y = (v * waveformCanvas.height) / 2;
    if (i === 0) canvasCtx.moveTo(x, y);
    else canvasCtx.lineTo(x, y);
    x += sliceWidth;
  }
  canvasCtx.lineTo(waveformCanvas.width, waveformCanvas.height / 2);
  canvasCtx.stroke();
}

async function startMic() {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    alert("Please paste your Gemini API key in the top bar first (get a free key at aistudio.google.com).");
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(mediaStream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);

    isRecording = true;
    toggleMicBtn.textContent = "⏹️ Stop Live Shield";
    toggleMicBtn.classList.add("recording");
    setStatus("listening", "LISTENING LIVE");
    micHint.textContent = "Listening... Sending 6-second native audio clips to Gemini API.";
    drawLiveWave();
    recordChunkCycle();
  } catch (err) {
    alert("Microphone access denied or unavailable: " + err.message);
  }
}

function stopMic() {
  isRecording = false;
  clearTimeout(chunkTimer);
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
  }
  if (audioContext) {
    audioContext.close();
  }
  cancelAnimationFrame(animationId);
  drawIdleWave();
  toggleMicBtn.textContent = "🎙️ Start Live Shield";
  toggleMicBtn.classList.remove("recording");
  setStatus("idle", "IDLE");
  micHint.textContent = "Live monitoring stopped.";
}

function recordChunkCycle() {
  if (!isRecording || !mediaStream) return;

  const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : MediaRecorder.isTypeSupported("audio/webm")
    ? "audio/webm"
    : "audio/mp4";

  const chunks = [];
  mediaRecorder = new MediaRecorder(mediaStream, { mimeType });

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  mediaRecorder.onstop = () => {
    if (chunks.length > 0) {
      const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
      analyzeAudioBlob(blob, mimeType.split(";")[0]);
    }
    if (isRecording) {
      recordChunkCycle();
    }
  };

  mediaRecorder.start();
  chunkTimer = setTimeout(() => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
  }, 6000);
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function analyzeAudioBlob(blob, mimeType) {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) return;

  setStatus("analyzing", "GEMINI ANALYZING AUDIO...");
  try {
    const base64Audio = await blobToBase64(blob);
    const parts = [
      { text: SYSTEM_PROMPT },
      {
        inlineData: {
          mimeType: mimeType,
          data: base64Audio
        }
      }
    ];
    const result = await callGemini(parts, apiKey);
    renderAnalysis(result, "Live Mic Audio");
  } catch (err) {
    console.error(err);
    micHint.textContent = "API Error: " + err.message;
  } finally {
    if (isRecording) setStatus("listening", "LISTENING LIVE");
    else setStatus("idle", "IDLE");
  }
}

async function analyzeText(text, sourceLabel) {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    alert("Please paste your Gemini API key in the top bar first.");
    return;
  }

  setStatus("analyzing", "GEMINI ANALYZING...");
  try {
    const parts = [
      { text: SYSTEM_PROMPT },
      { text: `Analyze this phone call dialogue:\n"${text}"` }
    ];
    const result = await callGemini(parts, apiKey);
    renderAnalysis(result, sourceLabel);
  } catch (err) {
    alert("Gemini API Error: " + err.message);
  } finally {
    setStatus(isRecording ? "listening" : "idle", isRecording ? "LISTENING LIVE" : "IDLE");
  }
}

async function callGemini(parts, apiKey) {
  const selectedModel = modelSelect.value;
  const fallbackModels = [
    selectedModel,
    selectedModel === "gemini-3.5-flash-lite" ? "gemini-3.8-flash" : "gemini-3.5-flash-lite"
  ];

  let lastError = null;

  for (const model of fallbackModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        rawText = rawText.replace(/```json|```/g, "").trim();
        return JSON.parse(rawText);
      }

      const errBody = await response.json().catch(() => ({}));
      const msg = errBody.error?.message || `HTTP ${response.status}`;
      lastError = new Error(msg);

      if (response.status === 503 || msg.toLowerCase().includes("high demand")) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      break;
    }
  }

  throw lastError || new Error("Gemini API temporarily busy. Please try again.");
}

function renderAnalysis(data, sourceLabel) {
  const score = Math.max(0, Math.min(100, Number(data.riskScore) || 0));
  const arcLength = 251.2;
  const offset = arcLength - (score / 100) * arcLength;

  let level = "safe";
  let color = "#22c55e";
  if (score >= 70) {
    level = "danger";
    color = "#ef4444";
  } else if (score >= 35) {
    level = "warn";
    color = "#f59e0b";
  }

  gaugeArc.style.strokeDashoffset = offset;
  gaugeArc.style.stroke = color;
  riskScoreEl.textContent = score;
  verdictLabelEl.textContent = data.verdict || (level === "danger" ? "HIGH RISK SCAM" : level === "warn" ? "SUSPICIOUS" : "SAFE");
  verdictLabelEl.className = `verdict ${level}`;

  scamTypeEl.textContent = data.scamType || "Unknown";
  adviceBoxEl.className = `advice-box ${level}`;
  immediateAdviceEl.textContent = data.immediateAdvice || "Stay alert during unknown calls.";

  // Tactics
  const tactics = Array.isArray(data.tactics) ? data.tactics : [];
  tacticCountEl.textContent = `${tactics.length} Flag${tactics.length === 1 ? "" : "s"}`;
  if (tactics.length === 0) {
    tacticsListEl.innerHTML = `<p class="placeholder-text">No manipulation tactics detected in this segment.</p>`;
  } else {
    tacticsListEl.innerHTML = tactics
      .map(
        (t) => `
      <div class="tactic-item ${t.severity || "high"}">
        <div class="tactic-head">
          <span>🚩 ${escapeHtml(t.name)}</span>
          <span>${(t.severity || "high").toUpperCase()}</span>
        </div>
        <div class="tactic-evidence">${escapeHtml(t.evidence)}</div>
      </div>`
      )
      .join("");
  }

  // Counter-questions
  const questions = Array.isArray(data.counterQuestions) ? data.counterQuestions : [];
  if (questions.length === 0) {
    questionsListEl.innerHTML = `<p class="placeholder-text">Call appears normal. No counter-questions needed.</p>`;
  } else {
    questionsListEl.innerHTML = questions
      .map(
        (q) => `
      <div class="question-item">
        <span>💬 ${escapeHtml(q)}</span>
        <button class="speak-btn" onclick="speakText('${escapeAttr(q)}')">🔊 Speak</button>
      </div>`
      )
      .join("");
  }

  // Log transcript
  if (data.transcript) {
    const placeholder = transcriptLogEl.querySelector(".placeholder-text");
    if (placeholder) placeholder.remove();
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const entry = document.createElement("div");
    entry.className = "log-entry";
    entry.innerHTML = `<div class="log-meta">[${time}] ${escapeHtml(sourceLabel)} | Risk: ${score}%</div><div>${escapeHtml(data.transcript)}</div>`;
    transcriptLogEl.prepend(entry);
  }
}

let currentAudio = null;

function pcmBase64ToWavBlob(base64Data, sampleRate = 24000) {
  const binaryStr = atob(base64Data);
  const pcmLength = binaryStr.length;
  const buffer = new ArrayBuffer(44 + pcmLength);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcmLength, true);

  const bytes = new Uint8Array(buffer, 44);
  for (let i = 0; i < pcmLength; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

async function speakText(text) {
  const apiKey = apiKeyInput.value.trim();

  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  if (!apiKey) {
    fallbackBrowserSpeak(text);
    return;
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Puck"
              }
            }
          }
        }
      })
    });

    if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);

    const data = await res.json();
    const audioPart = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!audioPart) throw new Error("No audio returned");

    const { data: base64Audio, mimeType = "audio/wav" } = audioPart.inlineData;
    let blob;

    if (mimeType.toLowerCase().includes("pcm") || mimeType.toLowerCase().includes("l16")) {
      const rateMatch = mimeType.match(/rate=(\d+)/i);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      blob = pcmBase64ToWavBlob(base64Audio, sampleRate);
    } else {
      const bin = atob(base64Audio);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      blob = new Blob([arr], { type: mimeType });
    }

    const audioUrl = URL.createObjectURL(blob);
    currentAudio = new Audio(audioUrl);
    currentAudio.onended = () => URL.revokeObjectURL(audioUrl);
    await currentAudio.play();
  } catch (err) {
    console.warn("Gemini TTS failed, using browser fallback:", err);
    fallbackBrowserSpeak(text);
  }
}

function fallbackBrowserSpeak(text) {
  if (!("speechSynthesis" in window)) return;
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-IN";
  window.speechSynthesis.speak(utter);
}
window.speakText = speakText;

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return String(str || "").replace(/'/g, "\\'").replace(/"/g, "&quot;");
}

toggleMicBtn.addEventListener("click", () => {
  if (isRecording) stopMic();
  else startMic();
});

analyzeTextBtn.addEventListener("click", () => {
  const txt = manualInput.value.trim();
  if (!txt) return alert("Enter some call dialogue first.");
  analyzeText(txt, "Manual Input");
});

document.querySelectorAll(".scenario-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.scenario;
    const scenario = SCENARIOS[key];
    if (!scenario) return;
    manualInput.value = scenario.text;
    speakText(scenario.text);
    analyzeText(scenario.text, `Demo: ${scenario.label}`);
  });
});

clearBtn.addEventListener("click", () => {
  if (isRecording) stopMic();
  gaugeArc.style.strokeDashoffset = 251.2;
  riskScoreEl.textContent = "0";
  verdictLabelEl.textContent = "WAITING";
  verdictLabelEl.className = "verdict safe";
  scamTypeEl.textContent = "No active threat";
  adviceBoxEl.className = "advice-box";
  immediateAdviceEl.textContent = "Start the mic or click a scenario to monitor call manipulation tactics in real time.";
  tacticsListEl.innerHTML = `<p class="placeholder-text">No red flags detected yet.</p>`;
  tacticCountEl.textContent = "0 Flags";
  questionsListEl.innerHTML = `<p class="placeholder-text">Counter-questions will appear here.</p>`;
  transcriptLogEl.innerHTML = `<p class="placeholder-text">Analyzed audio transcripts will appear here...</p>`;
  manualInput.value = "";
});
