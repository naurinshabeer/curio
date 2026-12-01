# Curio

**A personal visual library for everything you save from the internet.** Paste or share a link, and Curio fetches its title and image, files it into the right collection, and shows everything as a wall of cards you can search by meaning, not just by keyword. You can also ask it questions ("what did I save about sourdough?") and get answers drawn only from your own links, with sources.

It installs on Android like a native app and shows up in the phone's Share menu.

**Live app:** https://YOUR-ADDRESS.onrender.com &nbsp;·&nbsp; **Stack:** React · TypeScript · Tailwind CSS · Vite · Express · Supabase (Postgres, Auth, pgvector)

![Curio's library: a grid of saved links grouped into colour-coded collections](screenshots/library.png)

<p>
  <img src="screenshots/mobile-library.png" alt="Curio on a phone" width="260" />
  &nbsp;
  <img src="screenshots/mobile-share.png" alt="A link shared from another Android app opens straight in Curio's save dialog" width="260" />
</p>

## What it does

- **Save from anywhere.** Paste a link, or share it from YouTube, Instagram or Chrome on Android. The server fetches the page safely and pulls out the title, description, image and type (recipe, video, article…).
- **Automatic filing.** Curio suggests a collection for every link, and you can accept or change it.
- **Search by meaning.** Searching "dessert ideas" finds a chocolate cake recipe that never uses either word.
- **Ask your library.** Ask a question in plain English and get a short answer written from your saved links, with numbered citations that open the source.
- **Related links and "Surprise me".** Opening a link shows others you saved on the same theme, and "Surprise me" resurfaces things you forgot about.
- **Installable app.** It works as an installed Android app with its own icon, and opens instantly because the app itself is cached on the phone.

![Searching "dessert ideas" finds a cake recipe by meaning; the card is marked "Similar"](screenshots/semantic-search.png)

## The AI parts

They're built on **embeddings**, lists of 384 numbers that capture what a piece of text is about. The model (`bge-small-en-v1.5`, 34 MB) runs **inside the Express server**, so it costs nothing per request and link text never leaves the server for search. The vectors live in Postgres via **pgvector**, with an HNSW index.

**1. Hybrid search with AI keywords.** Each search combines Postgres full-text search with vector similarity. The small model turned out weak at one-word searches: "sweet" scores a brownie recipe about the same as an unrelated article. So when a link is saved, an LLM writes about 10 words people might search for it by ("dessert, sweet, baking…") in the background. This is *document expansion*. The keywords are indexed at the lowest weight, so title matches still rank first, and they're folded into the link's embedding. A result found only by meaning must also stand out from the rest of *your* library: a z-score of at least 2, with similarity of at least 0.6.

Measured on a 40-link test library with 24 searches, 6 of which should find nothing (`server/eval/`, run with `npx tsx eval/search.ts`):

| | Right links found | Wrong results shown | …on searches that should find nothing |
|---|---|---|---|
| Embeddings only (first version) | 72% | 28 | 13 |
| With AI keywords and the stricter rule | **86%** | **6** | **0** |

The test set's keywords were written by hand to resemble model output, so the second row is an estimate. The same change cut off-topic "You also saved" suggestions from 31 of 77 to 4 of 36.

**2. Categorisation as a cascade.** Each step is tried in order and only hands over when unsure:

```
rules (instant)  →  embedding similarity to each collection (~20 ms)  →  optional LLM (hard cases only)
```

Measured on test sets in `server/test/`:

| Test set | Rules only | Cascade (no LLM) |
|---|---|---|
| Realistic links, standard collection names (13) | 13 right | 13 right |
| Unusual names like "Yum", "Nerd stuff", "How minds work" (15) | 3 right, **2 wrong** | 8 right, **0 wrong** |

When it isn't sure, it suggests nothing rather than something wrong.

**3. "Ask your library" (RAG, retrieval-augmented generation).** The server retrieves up to 8 relevant links (by meaning, plus a keyword search for each important word in the question). It sends only those to an LLM (Google Gemini by default, or any OpenAI-compatible API), numbered, with instructions to answer only from them and cite `[n]`. Citations pointing to links that don't exist are stripped, and if nothing relevant is found the model isn't called at all. Saved page text is fenced as untrusted data, so a web page can't inject instructions.

## Engineering highlights

- **Security by default.** Every table has Postgres Row Level Security, and the API queries Supabase *as the logged-in user*. There's no admin key on the server, so a bug in the API still can't read someone else's data. Foreign keys include `user_id`, so the database itself refuses to file your link into another person's collection.
- **Safe link fetching (SSRF protection).** Fetching arbitrary URLs from a server is a classic attack route (e.g. `http://169.254.169.254` for cloud credentials). The server resolves DNS itself, rejects private, loopback and link-local addresses, and connects to the exact IP it checked, which defeats DNS rebinding. It re-checks every redirect, and enforces size limits, time limits and per-user rate limits.
- **Installable app (PWA).** A hand-written service worker (network-first pages, cache-first hashed assets, the API never cached), a web app manifest with an Android share target, and a strict Content Security Policy.
- **Fast on a tiny server.** The free plan gets a tenth of a CPU core, so the save dialog shows a link's preview as soon as the page is read, and the collection suggestion (which may call an LLM) arrives separately. Only the parts of a page that are actually used get parsed, which is 20 times faster on large pages, and the AI model loads when the server starts. The save flow's steps are timed with `Server-Timing` headers, visible in the browser's DevTools.
- **Tested.** 110 automated tests (`npm test -w server`) cover the URL-safety rules, HTML metadata extraction, request validation, the classifiers (scored on realistic links), the LLM client, the AI keyword cleaning and the RAG prompt and citation logic. A separate evaluation script (`server/eval/`) measures search quality.
- **Free to run.** One Render web service serves both the API and the built React app. Supabase hosts the database and logins, and the AI search model runs locally inside the server.

## How it fits together

```mermaid
flowchart LR
  phone["Browser / installed app<br/>React + TypeScript"] -->|"/api with login token"| api["Express API<br/>validation · rate limits"]
  phone -->|log in| auth["Supabase Auth"]
  api -->|"queries as the user (RLS)"| db[("Postgres + pgvector")]
  api --> emb["Embedding model<br/>(runs in-process)"]
  api -->|"untrusted pages, SSRF-guarded"| web(("The web"))
  api -.->|"Ask only, optional"| llm["LLM API<br/>(Gemini)"]
```

```
client/     React app: pages, components, state (React context), service worker
server/     Express API: routes → controllers (zod validation) → services
            services/metadata   safe fetching + HTML parsing
            services/ai         embeddings, LLM client, "Ask your library"
            services/categorise rules → similarity → LLM cascade
supabase/   SQL migrations: schema, RLS policies, search functions
```

## Run it locally

Requires Node.js 20.19+ (22 LTS recommended) and a free [Supabase](https://supabase.com) project.

```bash
npm install                          # installs client + server (npm workspaces)
cp server/.env.example server/.env   # add your Supabase URL + publishable key
cp client/.env.example client/.env   # the same two values, with VITE_ names
npm run dev                          # API on :4000, app on http://localhost:5173
```

Run each file in `supabase/migrations/` once, in order, in the Supabase SQL editor.

| Command | What it does |
|---|---|
| `npm run dev` | Run the client and server together, with live reload |
| `npm run typecheck` | Type-check both projects |
| `npm test -w server` | Run the automated tests |
| `npm run build` | Production build of both |

**Optional language model.** "Ask your library" and the hardest categorisation cases need an LLM. Add a free Google Gemini key (or Groq, or a local Ollama) in `server/.env`; see `server/.env.example`. Everything else works without one. On Gemini's free tier, Google may use what you send to improve its products. Ollama keeps everything on your own machine.

**Deploying:** the repository includes a Render Blueprint (`render.yaml`) that builds and runs the app as one free web service.
