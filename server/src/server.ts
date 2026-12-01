import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { aiEnabled, embedder } from "./services/ai/embeddings.service.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Curio API listening on http://localhost:${env.PORT}`);

  // Load the AI model now, in the background, instead of during someone's first
  // search or save. On a free server that wakes from sleep, this matters most.
  if (aiEnabled) {
    embedder.embedQuery("warm up").catch((err) => console.warn("[ai] couldn't preload the embedding model:", err));
  }
});
