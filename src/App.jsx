import { useEffect, useMemo, useRef, useState } from "react";
import {
  Aperture, Upload, SlidersHorizontal, Sun, ThermometerSun, Contrast,
  Download, Sparkles, Image as ImageIcon, RotateCcw, ChevronDown,
  Check, Film, Palette, Activity, Info
} from "lucide-react";

const PRESETS = [
  { id: "clean", name: "Clean Natural", note: "Neutral skin, restrained contrast", values: { exposure: 0, contrast: 1.04, saturation: 0.96, warmth: 2, fade: 0.02, tint: 0 } },
  { id: "teal", name: "Teal & Amber", note: "Cool shadows, warm highlights", values: { exposure: -0.05, contrast: 1.16, saturation: 1.08, warmth: 5, fade: 0.03, tint: -3 } },
  { id: "film", name: "Soft Film", note: "Gentle contrast and lifted blacks", values: { exposure: 0.08, contrast: 0.91, saturation: 0.88, warmth: 4, fade: 0.12, tint: 1 } },
  { id: "noir", name: "Neo Noir", note: "Deep blacks and muted color", values: { exposure: -0.12, contrast: 1.28, saturation: 0.58, warmth: -3, fade: 0.01, tint: -2 } },
  { id: "gold", name: "Golden Hour", note: "Warm highlights and soft roll-off", values: { exposure: 0.12, contrast: 1.08, saturation: 1.12, warmth: 12, fade: 0.04, tint: 2 } }
];

const DEFAULT = { exposure: 0, contrast: 1, saturation: 1, warmth: 0, fade: 0, tint: 0 };
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const hex = (r, g, b) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");

function analyzeImage(image) {
  const canvas = document.createElement("canvas");
  const max = 240;
  const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const bins = Array.from({ length: 5 }, () => []);
  const hist = { r: Array(16).fill(0), g: Array(16).fill(0), b: Array(16).fill(0) };
  let lum = 0, rSum = 0, bSum = 0, count = 0;
  const samples = [];
  for (let i = 0; i < data.length; i += 4 * 5) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lum += y; rSum += r; bSum += b; count++;
    hist.r[Math.min(15, r >> 4)]++;
    hist.g[Math.min(15, g >> 4)]++;
    hist.b[Math.min(15, b >> 4)]++;
    samples.push({ r, g, b, y });
  }
  samples.sort((a, b) => a.y - b.y);
  const palette = [0.08, 0.28, 0.5, 0.72, 0.92].map(p => {
    const s = samples[Math.floor((samples.length - 1) * p)];
    return hex(s.r, s.g, s.b);
  });
  const avg = lum / count;
  const temp = (rSum / count) - (bSum / count);
  const maxCount = Math.max(...hist.r, ...hist.g, ...hist.b);
  return {
    brightness: Math.round(avg / 255 * 100),
    temperature: temp > 10 ? "Warm" : temp < -10 ? "Cool" : "Balanced",
    temperatureDelta: Math.round(temp),
    palette,
    histogram: { ...hist, max: maxCount }
  };
}

function makeCube(settings, size = 17) {
  const lines = [
    "# LookLab generated 3D LUT",
    `TITLE "LookLab Custom Look"`,
    `LUT_3D_SIZE ${size}`,
    "DOMAIN_MIN 0.0 0.0 0.0",
    "DOMAIN_MAX 1.0 1.0 1.0",
    ""
  ];
  const { exposure, contrast, saturation, warmth, fade, tint } = settings;
  const exp = Math.pow(2, exposure);
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    let R = r / (size - 1), G = g / (size - 1), B = b / (size - 1);
    R = (R - 0.5) * contrast + 0.5; G = (G - 0.5) * contrast + 0.5; B = (B - 0.5) * contrast + 0.5;
    const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    R = y + (R - y) * saturation; G = y + (G - y) * saturation; B = y + (B - y) * saturation;
    R = R * exp + warmth / 255; B = B * exp - warmth / 255; G = G * exp + tint / 510;
    R = R * (1 - fade) + fade * 0.08; G = G * (1 - fade) + fade * 0.08; B = B * (1 - fade) + fade * 0.08;
    lines.push([R, G, B].map(v => clamp(v, 0, 1).toFixed(6)).join(" "));
  }
  return lines.join("\n");
}

function downloadFile(name, content, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function Slider({ label, value, min, max, step, display, onChange, icon: Icon }) {
  return <div className="slider-control">
    <div className="slider-head"><span>{Icon && <Icon size={14} />}{label}</span><strong>{display ?? value}</strong></div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
    <div className="range-ends"><span>{min}</span><span>{max}</span></div>
  </div>;
}

export default function App() {
  const [imageUrl, setImageUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [settings, setSettings] = useState(DEFAULT);
  const [activePreset, setActivePreset] = useState("clean");
  const [showOriginal, setShowOriginal] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const imageRef = useRef(null);

  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);

  const filter = useMemo(() => {
    const brightness = Math.pow(2, settings.exposure);
    const warm = settings.warmth * 0.12;
    return `brightness(${brightness}) contrast(${settings.contrast}) saturate(${settings.saturation}) sepia(${Math.max(0, warm / 30)}) hue-rotate(${settings.tint}deg)`;
  }, [settings]);

  function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    const url = URL.createObjectURL(file);
    setImageUrl(url); setFileName(file.name); setAnalysis(null);
    setSettings(DEFAULT); setActivePreset("clean"); setShowOriginal(false);
  }
  function onImageReady() {
    if (imageRef.current) setAnalysis(analyzeImage(imageRef.current));
  }
  function applyPreset(preset) { setSettings(preset.values); setActivePreset(preset.id); }
  function update(key, value) { setSettings(s => ({ ...s, [key]: value })); setActivePreset("custom"); }

  const recipe = useMemo(() => {
    if (!analysis) return "Upload a frame to receive a practical starting point.";
    const brightnessAdvice = analysis.brightness < 35 ? "Lift exposure carefully; protect practical highlights." : analysis.brightness > 68 ? "Recover highlights and lower exposure before adding contrast." : "Exposure sits in a useful middle range; shape contrast with restraint.";
    const tempAdvice = analysis.temperature === "Warm" ? "The frame leans warm. Check neutral surfaces before cooling the whole image." : analysis.temperature === "Cool" ? "The frame leans cool. Check skin and neutral surfaces before warming." : "The sampled RGB balance is fairly neutral.";
    return `${brightnessAdvice} ${tempAdvice} Treat this as a visual starting point, not a substitute for scopes or a calibrated display.`;
  }, [analysis]);

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><Aperture size={19}/></span><span>LOOK<span className="brand-light">LAB</span><small>COLOR SCIENCE ASSISTANT</small></span></a>
      <div className="top-meta"><span className="status-dot"/> LOCAL WORKSPACE <span className="top-divider"/> V1.0</div>
    </header>

    <main className="workspace">
      <section className="intro">
        <div className="eyebrow"><span/> FOR FILMMAKERS & COLORISTS</div>
        <h1>Find the feeling.<br/><em>Shape the image.</em></h1>
        <p>A considered starting point for cinematic color. Analyze a frame, explore a look, and export a 3D LUT for your grading workflow.</p>
      </section>

      <div className="main-grid">
        <section className="preview-column">
          <div className="section-top"><div><span className="section-index">01</span><h2>FRAME ANALYSIS</h2></div><span className="micro-label">SOURCE MONITOR</span></div>
          <div className={`preview-stage ${dragging ? "dragging" : ""}`}
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); loadFile(e.dataTransfer.files?.[0]); }}>
            {imageUrl ? <>
              <img ref={imageRef} src={imageUrl} onLoad={onImageReady} alt="Uploaded frame preview" style={{ filter: showOriginal ? "none" : filter }} />
              <div className="preview-overlay"><span><span className="live-dot"/> {showOriginal ? "ORIGINAL" : "LOOK APPLIED"}</span><button onClick={() => setShowOriginal(v => !v)}>{showOriginal ? "VIEW GRADE" : "VIEW ORIGINAL"}</button></div>
            </> : <button className="upload-prompt" onClick={() => fileInput.current?.click()}>
              <span className="upload-icon"><Upload size={22}/></span><strong>Drop a frame into the lab</strong><span>or browse your files</span><small>JPG · PNG · WEBP · LOCAL PROCESSING</small>
            </button>}
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={e => loadFile(e.target.files?.[0])}/>
          <div className="preview-footer"><span><ImageIcon size={13}/> {fileName || "NO SOURCE LOADED"}</span><span>PREVIEW IS NON-DESTRUCTIVE</span></div>

          <div className="analysis-grid">
            <div className="metric-card"><div className="metric-label"><Sun size={14}/> AVG. LUMINANCE</div><strong>{analysis ? `${analysis.brightness}%` : "—"}</strong><span>{analysis ? "Sampled frame average" : "Awaiting frame"}</span></div>
            <div className="metric-card"><div className="metric-label"><ThermometerSun size={14}/> COLOR BIAS</div><strong>{analysis?.temperature || "—"}</strong><span>{analysis ? `RGB delta ${analysis.temperatureDelta > 0 ? "+" : ""}${analysis.temperatureDelta}` : "Awaiting frame"}</span></div>
            <div className="metric-card palette-card"><div className="metric-label"><Palette size={14}/> TONAL PALETTE</div><div className="swatches">{(analysis?.palette || ["#24272b","#3c4148","#626a70","#9ca1a2","#d0cbc0"]).map((c,i)=><span key={i} style={{background:c}} title={c}/>)}</div><span>{analysis ? "Shadows → highlights" : "Sample palette preview"}</span></div>
          </div>

          <div className="insight-card"><div className="insight-icon"><Sparkles size={16}/></div><div><div className="insight-title">LAB NOTES <span>AI-STYLE GUIDANCE</span></div><p>{recipe}</p></div></div>

          {analysis && <div className="histogram-card"><div className="hist-title"><Activity size={14}/> RGB DISTRIBUTION <span>16-BIN SAMPLE</span></div><div className="histogram">
            {["r","g","b"].map(channel=><div className={`hist-row ${channel}`} key={channel}>{analysis.histogram[channel].map((v,i)=><i key={i} style={{height:`${Math.max(3, v / analysis.histogram.max * 100)}%`}}/>)}</div>)}
          </div></div>}
        </section>

        <aside className="controls-column">
          <div className="section-top"><div><span className="section-index">02</span><h2>LOOK DEVELOPMENT</h2></div><SlidersHorizontal size={16} className="muted-icon"/></div>
          <div className="control-panel">
            <div className="panel-heading"><div><span className="panel-kicker">01 / CREATIVE DIRECTION</span><h3>Choose a starting look</h3></div><Film size={18}/></div>
            <div className="preset-list">
              {PRESETS.map(p=><button key={p.id} className={`preset ${activePreset===p.id?"selected":""}`} onClick={()=>applyPreset(p)}>
                <span className={`preset-chip ${p.id}`}></span><span className="preset-copy"><strong>{p.name}</strong><small>{p.note}</small></span>{activePreset===p.id && <Check size={15}/>}
              </button>)}
            </div>
            <div className="control-divider"/>
            <div className="panel-heading adjust-heading"><div><span className="panel-kicker">02 / FINE ADJUSTMENTS</span><h3>Dial in the image</h3></div><span className="custom-tag">{activePreset === "custom" ? "CUSTOM" : "LIVE"}</span></div>
            <Slider label="Exposure" icon={Sun} value={settings.exposure} min={-2} max={2} step={0.05} display={`${settings.exposure > 0 ? "+" : ""}${settings.exposure.toFixed(2)} EV`} onChange={v=>update("exposure",v)}/>
            <Slider label="Contrast" icon={Contrast} value={settings.contrast} min={0.5} max={1.6} step={0.01} display={`${settings.contrast.toFixed(2)}×`} onChange={v=>update("contrast",v)}/>
            <Slider label="Saturation" icon={Palette} value={settings.saturation} min={0} max={1.6} step={0.01} display={`${Math.round(settings.saturation*100)}%`} onChange={v=>update("saturation",v)}/>
            <Slider label="Warmth" icon={ThermometerSun} value={settings.warmth} min={-20} max={20} step={1} display={`${settings.warmth > 0 ? "+" : ""}${settings.warmth}`} onChange={v=>update("warmth",v)}/>
            <Slider label="Fade" icon={SlidersHorizontal} value={settings.fade} min={0} max={0.25} step={0.01} display={`${Math.round(settings.fade*100)}%`} onChange={v=>update("fade",v)}/>
            <Slider label="Tint" icon={Palette} value={settings.tint} min={-10} max={10} step={1} display={`${settings.tint > 0 ? "+" : ""}${settings.tint}`} onChange={v=>update("tint",v)}/>
            <div className="panel-actions"><button className="reset-button" onClick={()=>{setSettings(DEFAULT);setActivePreset("custom");}}><RotateCcw size={14}/> RESET</button><button className="export-button" onClick={()=>downloadFile("looklab-custom-look.cube",makeCube(settings))}><Download size={15}/> EXPORT 3D LUT <span>.CUBE</span></button></div>
            <p className="export-note"><Info size={12}/> Exported LUTs contain the current adjustments. Preview filters are approximations; validate the LUT in your grading application.</p>
          </div>
          <div className="workflow-note"><span className="workflow-number">03</span><div><strong>BUILT FOR YOUR PIPELINE</strong><p>Use the exported .cube as a creative starting point in DaVinci Resolve, Premiere Pro, or other LUT-compatible tools. Always balance and match shots before applying a look.</p></div></div>
        </aside>
      </div>
      <footer><span>LOOKLAB <b>© 2026</b></span><span>MADE FOR THE CRAFT OF THE IMAGE</span><span>YOUR FRAMES STAY ON YOUR DEVICE</span></footer>
    </main>
  </div>;
}