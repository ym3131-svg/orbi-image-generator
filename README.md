# ORBI Image Generator

ORBI is a Next.js app for generating brand-aligned campaign product photography. Import products, analyze creative references, and run a multi-step generation pipeline with quality scoring — powered by OpenAI and Google Gemini.

## Features

- **Campaign workspaces** — organize products, presets, and creative references per brand or campaign
- **Product import** — upload images or import from a product URL; vision analysis extracts materials, colors, and visual DNA
- **Creative references** — import brand reference images or scrape a brand website for visual direction
- **Image generation** — generate campaign shots with OpenAI (`gpt-image-1`) or Gemini image models
- **Quality pipeline** — optional scoring for product match, brand fidelity, lighting realism, reflections, and environmental integration
- **Provider settings** — configure API keys and models in the UI at `/settings`, or via environment variables

## Prerequisites

- [Node.js](https://nodejs.org/) 20+
- An [OpenAI API key](https://platform.openai.com/api-keys) and/or [Google Gemini API key](https://aistudio.google.com/apikey)

## Getting started

### 1. Clone the repo

```bash
git clone https://github.com/ym3131-svg/orbi-image-generator.git
cd orbi-image-generator
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure API keys

Create a `.env.local` file in the project root (this file is gitignored and never committed):

```bash
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=...
```

Optional overrides:

```bash
OPENAI_MODEL=gpt-image-1
GEMINI_MODEL=gemini-2.5-flash-image
```

You can also add keys in the app under **Settings** (`/settings`). Keys saved there are stored in your browser's local storage.

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Run the production server |
| `npm run lint` | Run ESLint |

## Project layout

```
app/           Next.js App Router pages and API routes
components/    UI components
lib/           Generation pipeline, scoring, product analysis, providers
public/        Sample product and creative reference assets
scripts/       Developer diagnostics and validation scripts
```

## Deploying

This app can be deployed on [Vercel](https://vercel.com) or any Node.js host that supports Next.js 16.

Set `OPENAI_API_KEY` and/or `GEMINI_API_KEY` as environment variables in your hosting provider. Do not commit `.env.local`.

### Protecting a public deployment

API routes fall back to server environment keys, so a publicly reachable deployment should set `ORBI_API_ACCESS_TOKEN`:

```bash
ORBI_API_ACCESS_TOKEN=some-long-random-string
```

When set, every API request must carry the token. Unlock a browser once by visiting:

```
https://your-deployment.example.com/api/unlock?token=some-long-random-string
```

This stores an HTTP-only cookie; the app then works normally in that browser. Without the token configured (local development), browser requests are restricted to same-origin and behavior is unchanged.

## Sharing with collaborators

1. Invite them as collaborators on the GitHub repo (private repos), or share the public repo URL.
2. Each person clones the repo, runs `npm install`, and adds their own API keys.
3. Workspaces and provider keys saved in the browser are per-user — they are not synced through git.

## Security notes

- Never commit API keys or `.env.local`.
- Generated images and uploaded assets in `public/` may contain brand or product content — review before pushing if you fork this repo for a new project.

## License

Private project. All rights reserved unless otherwise specified by the repository owner.
