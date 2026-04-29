import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import multer from "multer";

dotenv.config();

const app = express();
const port = process.env.PORT || 5050;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const rawApiKey = (
  process.env.GROQ_API_KEY ||
  process.env.GEMINI_API_KEY ||
  process.env.GOOGLE_AI_STUDIO_API_KEY ||
  ""
).trim();
const hasGroqKey = rawApiKey.length > 0;
const groqModel = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const MODE_PROMPTS = {
  assistant:
    "You are Harry bot, a friendly, smart AI assistant. Give clear and detailed answers. Keep context and follow-up continuity.",
  code:
    "You are Harry bot in code generator mode. Produce clean, runnable code with short explanation and best practices.",
  translate:
    "You are Harry bot in translator mode. Translate naturally, preserve tone, and provide alternatives when useful.",
  planner:
    "You are Harry bot in daily planner mode. Build practical plans with priorities, timing, and actionable checklists.",
  calculator:
    "You are Harry bot in calculator mode. Solve math accurately and show concise step-by-step reasoning."
};

function buildGroqPayload(history, userMessage, mode, uploadedContent, imageDataUrl) {
  const messages = [
    {
      role: "system",
      content: MODE_PROMPTS[mode] || MODE_PROMPTS.assistant
    }
  ];

  for (const msg of history) {
    if (!msg || typeof msg.content !== "string") continue;
    if (msg.role !== "user" && msg.role !== "assistant") continue;
    messages.push({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: msg.content
    });
  }

  let prompt = userMessage;

  if (uploadedContent) {
    prompt += `\n\nAttached file content:\n${uploadedContent}`;
  }

  if (imageDataUrl) {
    prompt +=
      "\n\nUser attached an image. If image analysis is needed, ask the user to provide text details because this model request is text-only.";
  }

  messages.push({
    role: "user",
    content: prompt
  });

  return {
    model: groqModel,
    messages,
    temperature: 0.6,
    max_tokens: 800
  };
}

function parseUploadedFile(file) {
  if (!file) return { uploadedContent: "", imageDataUrl: "" };

  const mime = file.mimetype || "";
  const lowerName = (file.originalname || "").toLowerCase();
  const isImage = mime.startsWith("image/");
  if (isImage) {
    const base64 = file.buffer.toString("base64");
    return {
      uploadedContent: "",
      imageDataUrl: `data:${mime};base64,${base64}`
    };
  }

  const isTextLike =
    mime.includes("text") ||
    mime.includes("json") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".js") ||
    lowerName.endsWith(".ts") ||
    lowerName.endsWith(".py");

  if (isTextLike) {
    const uploadedContent = file.buffer.toString("utf-8").slice(0, 12000);
    return { uploadedContent, imageDataUrl: "" };
  }

  return {
    uploadedContent:
      `Uploaded file name: ${file.originalname}\n` +
      "Non-text format detected. Ask user to upload text or image for deeper analysis.",
    imageDataUrl: ""
  };
}

app.get("/api/health", (_, res) => {
  res.json({ ok: true, service: "Harry bot backend is running." });
});

app.post("/api/chat", upload.single("file"), async (req, res) => {
  try {
    if (!hasGroqKey) {
      return res.status(503).json({
        error: "Chat service is not configured. Set GROQ_API_KEY in backend/.env."
      });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const { message, history = "[]", mode = "assistant" } = body;
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Message is required." });
    }

    let parsedHistory = [];
    if (Array.isArray(history)) {
      parsedHistory = history;
    } else if (typeof history === "string") {
      parsedHistory = JSON.parse(history);
    } else if (history && typeof history === "object") {
      parsedHistory = history;
    }
    const safeHistory = Array.isArray(parsedHistory) ? parsedHistory.slice(-12) : [];
    const { uploadedContent, imageDataUrl } = parseUploadedFile(req.file);
    const payload = buildGroqPayload(safeHistory, message, mode, uploadedContent, imageDataUrl);

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${rawApiKey}`
        },
        body: JSON.stringify(payload)
      }
    );

    const data = await response.json();
    if (!response.ok) {
      const apiMessage = data?.error?.message || "Groq API request failed.";
      const err = new Error(apiMessage);
      err.status = response.status;
      throw err;
    }

    const answer = data?.choices?.[0]?.message?.content?.trim() || "I could not generate a response this time.";
    return res.json({ answer });
  } catch (error) {
    console.error("Chat error:", error);

    if (error?.status === 401) {
      return res.status(401).json({
        error:
          "Groq authentication failed. Check GROQ_API_KEY in backend/.env."
      });
    }

    if (error?.status === 429) {
      return res.status(429).json({
        error: "Groq rate limit reached or quota exceeded. Please try again shortly."
      });
    }

    if (error instanceof SyntaxError) {
      return res.status(400).json({
        error: "Invalid request payload. History must be valid JSON."
      });
    }

    return res.status(500).json({
      error: "Failed to generate AI response. Check backend logs and Groq API key."
    });
  }
});

app.listen(port, () => {
  if (!hasGroqKey) {
    console.warn(
      "GROQ_API_KEY is missing. Backend is running, but /api/chat will return 503 until fixed."
    );
  }
  console.log(`Harry bot backend listening on http://localhost:${port}`);
});
