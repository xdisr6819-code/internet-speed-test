const $ = (id) => document.getElementById(id);
const DOWN_URL = "https://speed.cloudflare.com/__down";
const UP_URL = "https://speed.cloudflare.com/__up";
let activeController = null;
let running = false;

function setProgress(value, phase, state) {
  $("progressBar").style.width = `${Math.max(0, Math.min(100, value))}%`;
  $("phaseLabel").textContent = phase;
  $("testState").textContent = state;
}
function setGauge(value, caption, unit = "Mbps") {
  $("gaugeValue").textContent = value;
  $("gaugeCaption").textContent = caption;
  $("gaugeUnit").textContent = unit;
}
function setMetric(id, value, unit) {
  $(id).innerHTML = `${value} <small>${unit}</small>`;
}
function formatMbps(bytes, ms) {
  return (bytes * 8 / (ms / 1000) / 1e6).toFixed(2);
}
function percentileAverage(values) {
  if (!values.length) return 0;
  return values.reduce((a,b) => a+b, 0) / values.length;
}
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function checkAbort() { if (!running) throw new DOMException("Test stopped", "AbortError"); }

async function measurePing(signal) {
  const samples = [];
  for (let i = 0; i < 5; i++) {
    checkAbort();
    const start = performance.now();
    const response = await fetch(`${DOWN_URL}?bytes=0&cache=${Date.now()}-${i}`, {cache:"no-store", signal});
    if (!response.ok) throw new Error(`เซิร์ฟเวอร์ตอบกลับ ${response.status}`);
    await response.arrayBuffer();
    samples.push(performance.now() - start);
    setProgress(4 + (i + 1) * 3, `กำลังวัด Ping (${i+1}/5)`, "กำลังทดสอบ");
  }
  const avg = percentileAverage(samples);
  const jitter = samples.length > 1
    ? percentileAverage(samples.slice(1).map((v,i) => Math.abs(v - samples[i])))
    : 0;
  return {ping: avg, jitter};
}

async function measureDownload(signal) {
  const sizes = [5_000_000, 10_000_000];
  const rates = [];
  for (let i = 0; i < sizes.length; i++) {
    checkAbort();
    const start = performance.now();
    const response = await fetch(`${DOWN_URL}?bytes=${sizes[i]}&cache=${Date.now()}-${i}`, {cache:"no-store", signal});
    if (!response.ok || !response.body) throw new Error("ไม่สามารถดาวน์โหลดข้อมูลจากเซิร์ฟเวอร์ทดสอบได้");
    const reader = response.body.getReader();
    let received = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      received += value.byteLength;
      const fraction = Math.min(received / sizes[i], 1);
      setProgress(19 + (i * 2 + fraction) * 15, `กำลังทดสอบ Download · ${(received/1e6).toFixed(1)} MB`, "กำลังทดสอบ");
      checkAbort();
    }
    const elapsed = performance.now() - start;
    if (received > 0 && elapsed > 0) rates.push(Number(formatMbps(received, elapsed)));
  }
  return percentileAverage(rates);
}

async function measureUpload(signal) {
  const sizes = [2_000_000, 5_000_000];
  const rates = [];
  for (let i = 0; i < sizes.length; i++) {
    checkAbort();
    const payload = new Uint8Array(sizes[i]);
    // Randomized content avoids overly optimistic compression/caching effects.
    if (window.crypto && crypto.getRandomValues) {
      for (let p = 0; p < payload.length; p += 65536) crypto.getRandomValues(payload.subarray(p, Math.min(p+65536, payload.length)));
    }
    const start = performance.now();
    const response = await fetch(`${UP_URL}?cache=${Date.now()}-${i}`, {
      method:"POST", body:payload, cache:"no-store", signal,
      headers:{"Content-Type":"application/octet-stream"}
    });
    if (!response.ok) throw new Error(`อัปโหลดทดสอบไม่สำเร็จ (${response.status})`);
    await response.arrayBuffer();
    const elapsed = performance.now() - start;
    rates.push(Number(formatMbps(sizes[i], elapsed)));
    setProgress(65 + (i+1)*15, `กำลังทดสอบ Upload · ${(sizes[i]/1e6).toFixed(0)} MB`, "กำลังทดสอบ");
  }
  return percentileAverage(rates);
}

async function runTest() {
  if (running) return;
  running = true;
  activeController = new AbortController();
  const signal = activeController.signal;
  $("startButton").disabled = true;
  $("stopButton").disabled = false;
  $("pingValue").innerHTML = "— <small>ms</small>";
  $("jitterValue").innerHTML = "— <small>ms</small>";
  $("downloadValue").innerHTML = "— <small>Mbps</small>";
  $("uploadValue").innerHTML = "— <small>Mbps</small>";
  setGauge("—", "PING");
  setProgress(2, "กำลังเตรียมการทดสอบ", "กำลังทดสอบ");

  try {
    const latency = await measurePing(signal);
    setMetric("pingValue", latency.ping.toFixed(1), "ms");
    setMetric("jitterValue", latency.jitter.toFixed(1), "ms");
    setGauge(latency.ping.toFixed(1), "PING", "ms");

    const download = await measureDownload(signal);
    setMetric("downloadValue", download.toFixed(2), "Mbps");
    setGauge(download.toFixed(2), "DOWNLOAD");

    const upload = await measureUpload(signal);
    setMetric("uploadValue", upload.toFixed(2), "Mbps");
    setGauge(upload.toFixed(2), "UPLOAD");

    setProgress(100, "ทดสอบเสร็จสมบูรณ์", "เสร็จแล้ว");
    saveResult({ping:latency.ping, jitter:latency.jitter, download, upload, date:new Date().toLocaleString("th-TH")});
  } catch (error) {
    if (error.name === "AbortError") {
      setProgress(0, "หยุดการทดสอบแล้ว", "หยุดแล้ว");
    } else {
      console.error(error);
      setProgress(0, "ทดสอบไม่สำเร็จ: " + (error.message || "เกิดข้อผิดพลาด"), "เกิดข้อผิดพลาด");
      $("phaseLabel").textContent += " · ตรวจสอบการเชื่อมต่อแล้วลองใหม่";
    }
  } finally {
    running = false;
    activeController = null;
    $("startButton").disabled = false;
    $("stopButton").disabled = true;
  }
}
function saveResult(result) {
  try {
    localStorage.setItem("internetSpeedTestLast", JSON.stringify(result));
    renderLastResult();
  } catch {}
}
function renderLastResult() {
  const raw = localStorage.getItem("internetSpeedTestLast");
  if (!raw) { $("lastResult").textContent = "ยังไม่มีผลการทดสอบ"; return; }
  try {
    const r = JSON.parse(raw);
    $("lastResult").innerHTML = `<div class="last-line"><strong>${r.date}</strong><br>↓ Download: ${Number(r.download).toFixed(2)} Mbps<br>↑ Upload: ${Number(r.upload).toFixed(2)} Mbps<br>Ping: ${Number(r.ping).toFixed(1)} ms · Jitter: ${Number(r.jitter).toFixed(1)} ms</div>`;
  } catch { $("lastResult").textContent = "ไม่มีข้อมูลผลทดสอบ"; }
}
async function loadIP() {
  const services = ["https://api64.ipify.org?format=json", "https://api.ipify.org?format=json"];
  for (const url of services) {
    try {
      const response = await fetch(url, {cache:"no-store"});
      if (!response.ok) continue;
      const data = await response.json();
      if (data.ip) { $("ipValue").textContent = data.ip; return; }
    } catch {}
  }
  $("ipValue").textContent = "ไม่สามารถตรวจสอบได้";
}
function init() {
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  $("connectionType").textContent = connection?.effectiveType ? connection.effectiveType.toUpperCase() : "เบราว์เซอร์ไม่รองรับ";
  $("browserValue").textContent = navigator.userAgent.includes("Android") ? "Android Browser" : navigator.userAgent.includes("Windows") ? "Windows Browser" : "Web Browser";
  $("startButton").addEventListener("click", runTest);
  $("stopButton").addEventListener("click", () => activeController?.abort());
  $("clearHistory").addEventListener("click", () => {
    localStorage.removeItem("internetSpeedTestLast");
    renderLastResult();
  });
  renderLastResult();
  loadIP();
}
init();
