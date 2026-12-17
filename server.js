import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));

app.get("/api/health", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    ok: true,
    configured: Boolean(GEMINI_API_KEY),
    provider: "Google Gemini",
    model: GEMINI_MODEL
  });
});

// Simple per-process rate limit to reduce accidental request bursts.
const buckets = new Map();
function rateLimit(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const b = buckets.get(key) || { start: now, count: 0 };
  if (now - b.start >= 60_000) {
    b.start = now;
    b.count = 0;
  }
  b.count += 1;
  buckets.set(key, b);
  if (b.count > 15) {
    return res.status(429).json({ error: "Too many messages in a short time. Please wait a minute." });
  }
  next();
}

const instructions = `You are KhushGPT, a friendly and capable AI learning assistant.
Understand natural language, spelling mistakes, and follow-up questions using the conversation context.
For mathematics, physics, and chemistry, explain the method clearly: identify what is asked, list relevant known values, choose the appropriate law or equation, explain why it applies, solve step by step, check units, and verify the result. Adapt to a Class 11/JEE learner when relevant.
Do not claim to reveal private hidden chain-of-thought. Give a concise explanation of the method and the important reasoning steps instead.
Be accurate, ask one focused clarification if essential information is missing, and never pretend to have searched the web or used a tool when you have not.`;

function extractText(data) {
  if (typeof data?.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const pieces = [];
  for (const step of (Array.isArray(data?.steps) ? data.steps : [])) {
    if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
    for (const item of step.content) {
      if (item?.type === "text" && typeof item.text === "string") pieces.push(item.text);
    }
  }
  return pieces.join("\n").trim();
}

app.post("/api/chat", rateLimit, async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(503).json({ error: "The server is running, but its Gemini API key has not been configured." });
  }

  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "No chat messages were provided." });
  }

  const transcript = messages.slice(-24).map((m) => {
    const role = m?.role === "assistant" ? "KhushGPT" : "Student";
    const content = typeof m?.content === "string" ? m.content.slice(0, 6000).trim() : "";
    return content ? `${role}: ${content}` : "";
  }).filter(Boolean).join("\n\n");

  if (!transcript || !messages.some((m) => m?.role === "user" && typeof m?.content === "string" && m.content.trim())) {
    return res.status(400).json({ error: "Please enter a message before sending." });
  }

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      ,
  headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_API_KEY,
      "Api-Revision": "2026-05-20"
  },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        input: `${instructions}\n\nConversation:\n${transcript}\n\nReply to the latest Student message as KhushGPT.`
      }),
      signal: AbortSignal.timeout(60_000)
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const detail = data?.error?.message || `Google Gemini returned HTTP ${upstream.status}.`;
      return res.status(upstream.status === 429 ? 429 : 502).json({ error: detail });
    }

    const answer = extractText(data);
    if (!answer) {
      return res.status(502).json({ error: "Gemini replied, but no text answer was found in its response." });
    }
    return res.json({ answer });
  } catch (error) {
    const message = error?.name === "TimeoutError"
      ? "The Gemini request timed out. Please try again."
      : "The server could not connect to Google Gemini. Please check the server logs and try again.";
    return res.status(502).json({ error: message });
  }
});

// Send the app shell for other browser routes; API routes above remain explicit.
app.get("/{*path}", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`KhushGPT is listening on port ${PORT}`);
});
