# LookLab — Cinematic Color Science Assistant

LookLab is a browser-based color workflow companion for filmmakers, cinematographers, and colorists. Upload a still frame, inspect a lightweight image analysis, audition creative looks, fine-tune controls, and export a `.cube` 3D LUT.

## Features

- **Local image workflow:** images are processed in your browser; they are not uploaded to a server.
- **Frame analysis:** average luminance estimate, simple RGB temperature bias, five-point tonal palette, and RGB histogram.
- **Look presets:** Clean Natural, Teal & Amber, Soft Film, Neo Noir, and Golden Hour.
- **Live controls:** exposure, contrast, saturation, warmth, fade, and tint.
- **3D LUT export:** exports the current settings as a 17-point `.cube` LUT.
- **Responsive dark UI:** designed for desktop and tablet, with a mobile layout.

## Requirements

- Node.js 18 or newer
- npm (included with Node.js)
- gunicorn>=22.0

## Run locally

```bash
# 1. Clone the repository
git clone https://github.com/YOUR-USERNAME/looklab.git
cd looklab

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## Production build

```bash
npm run build
npm run preview
```

The production-ready site is generated in `dist/`.

## How to use

1. Drop a JPG, PNG, or WEBP frame into the preview area, or click to browse.
2. Review the luminance estimate, RGB bias, palette, and histogram.
3. Choose a preset, then adjust the controls.
4. Toggle **View Original** to compare the source with the browser preview.
5. Select **Export 3D LUT** to save the current grade as `looklab-custom-look.cube`.
6. Import the `.cube` file into a compatible grading application and validate it on your footage.

## Important color-science notes

LookLab is a creative assistant, not a calibrated grading system or a replacement for DaVinci Resolve scopes. Its image analysis is a lightweight sample of the uploaded still. The browser preview uses CSS filters and is intentionally approximate; the exported LUT is generated separately from the control values and will not be pixel-identical to the browser preview. The generated LUT is a creative starting point, not a camera-specific transform, input transform, display transform, or color-managed pipeline.

For reliable results:
- Work on properly exposed and white-balanced footage.
- Use a color-managed workflow and a calibrated display where possible.
- Match shots before applying a creative look.
- Check skin tones, highlight detail, and shadow detail with proper scopes.
- Test exported LUTs on representative footage before using them in a final project.

## Tech stack

- React 18
- Vite 6
- Lucide React
- Vanilla CSS

## Project structure

```text
looklab/
├── index.html
├── package.json
├── README.md
├── LICENSE
├── .gitignore
└── src/
    ├── App.jsx
    ├── main.jsx
    └── styles.css
```

## License

MIT. See [LICENSE](./LICENSE).
