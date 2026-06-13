# 🎨 Vibe Canvas

> An AI-powered generative art experience that transforms a single word or emotion into a living, breathing visual — unique every time.

**Submitted for the Microsoft Agent Leagues Hackathon**

Type **"chaos"** and watch particles collide in furious reds and blacks.
Type **"serenity"** and witness slow drifting blues bloom across the screen.

---

## ✨ What It Does

Vibe Canvas takes a single word or emotion as input and generates a real-time, animated particle visualization that reflects the *energy*, *color psychology*, and *movement* of that word.

| Word          | Visual Behavior                                  |
|---------------|---------------------------------------------------|
| `chaos`       | Fast, colliding particles in reds & blacks       |
| `serenity`    | Slow drifting blues that bloom across the screen |
| `joy`         | Bouncy, sparkling yellows & oranges              |
| `melancholy`  | Slow falling grays & purples, like rain          |
| `wonder`      | Swirling purples orbiting a moving center        |
| `anger`       | Violent red/black collisions                     |
| `love`        | Soft pulsing pinks                               |
| `hope`        | Gentle swirling pastels                          |
| *anything else* | A unique deterministic visual generated from the word itself (and optionally via AI) |

---

## 🚀 How to Use

### Option 1 — Just open it (easiest)

1. Download or clone this repository.
2. Open the `index.html` file directly in any modern web browser (Chrome, Edge, Firefox).
3. Type a word or emotion into the input box and click **Generate**.
4. Watch the canvas transform!

> No installation, build step, or server required — it's pure HTML, CSS, and JavaScript.

### Option 2 — Run with a local server (recommended for development)

Some browsers restrict certain features when opening files via `file://`. For the smoothest experience, serve the folder locally:

**Using VS Code:**
1. Open this folder in [Visual Studio Code](https://code.visualstudio.com/).
2. Install the **Live Server** extension.
3. Right-click `index.html` → **Open with Live Server**.

**Using Python:**
```bash
# Python 3
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

**Using Node.js:**
```bash
npx serve .
```

---

## 🧠 (Optional) Enabling AI-Powered Mood Generation

By default, Vibe Canvas works **fully offline** using a built-in mood lookup table plus a deterministic "hash-based" generator for any word not in the table — so every word always produces *something* unique, even without an API key.

To enable **true AI-generated mood profiles** for arbitrary words:

1. Open `script.js`.
2. Locate the `CONFIG` object near the top of the file.
3. Set your provider and endpoint:

```js
const CONFIG = {
  PROVIDER: "anthropic", // or "openai" / "ollama"
  API_KEY: "YOUR_API_KEY_HERE",
  ENDPOINT: "https://api.anthropic.com/v1/messages",
};
```

> ⚠️ **Security Note:** Never commit real API keys to a public repository. For production or public deployments, route requests through your own backend/serverless proxy that holds the key securely, and point `ENDPOINT` to that proxy instead.

---

## 📁 Project Structure

```
vibe-canvas/
├── index.html      # Main HTML structure & UI overlay
├── style.css       # Dark, glassmorphism-styled UI and layout
├── particle.js      # Particle class + mood-driven physics behaviors
├── script.js        # Mood profiles, AI integration, animation loop
└── README.md        # You are here
```

---

## 🛠️ Built With

- Github Copilot, Visual Studio Code, HTML5 Canvas
- Vanilla JavaScript (no frameworks)
- CSS3 (glassmorphism UI)
- Optional: LLM API integration (Anthropic Claude / OpenAI / Ollama) for dynamic mood interpretation

---

## 🏆 Hackathon

This project was created as part of the **Microsoft Agent Leagues Hackathon**.

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
