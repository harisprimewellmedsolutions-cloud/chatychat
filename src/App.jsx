import { useEffect, useMemo, useRef, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "/api/chat";
const HISTORY_KEY = "harry_bot_messages_v1";
const THEME_KEY = "harry_bot_theme_v1";

const modes = [
  { value: "assistant", label: "Assistant" },
  { value: "code", label: "Code Generator" },
  { value: "translate", label: "Translator" },
  { value: "planner", label: "Daily Planner" },
  { value: "calculator", label: "Calculator" }
];

function App() {
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem(HISTORY_KEY);
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || "dark");
  const [mode, setMode] = useState("assistant");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const endRef = useRef(null);
  const recognitionRef = useRef(null);

  const canUseSpeechInput = useMemo(() => {
    return "webkitSpeechRecognition" in window || "SpeechRecognition" in window;
  }, []);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(messages));
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    document.body.dataset.theme = theme;
  }, [theme]);

  const historyForApi = useMemo(() => messages.slice(-10), [messages]);

  const typeAssistantMessage = (text) => {
    const id = crypto.randomUUID();
    setMessages((prev) => [...prev, { id, role: "assistant", content: "" }]);

    let i = 0;
    const timer = setInterval(() => {
      i += 3;
      setMessages((prev) =>
        prev.map((msg) => (msg.id === id ? { ...msg, content: text.slice(0, i) } : msg))
      );
      if (i >= text.length) clearInterval(timer);
    }, 16);
  };

  const speak = (text) => {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1;
    utter.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async () => {
    const prompt = input.trim();
    if (!prompt || isLoading) return;

    const userMsg = { id: crypto.randomUUID(), role: "user", content: prompt };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append("message", prompt);
      formData.append("history", JSON.stringify(historyForApi));
      formData.append("mode", mode);
      if (selectedFile) formData.append("file", selectedFile);

      const response = await fetch(API_URL, { method: "POST", body: formData });
      const rawText = await response.text();
      let data = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error("Server returned invalid JSON. Check backend status and logs.");
        }
      }

      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }

      const answer = typeof data.answer === "string" ? data.answer : "No answer received from server.";
      typeAssistantMessage(answer);
      speak(answer);
      setSelectedFile(null);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `Error: ${error.message}`
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleListening = () => {
    if (!canUseSpeechInput) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => setIsListening(false);

    recognition.start();
  };

  const clearChat = () => {
    setMessages([]);
    localStorage.removeItem(HISTORY_KEY);
    window.speechSynthesis?.cancel();
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>Harry bot</h1>
        <p>Your AI assistant for coding, study, life, and work.</p>

        <label className="label">Mode</label>
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          {modes.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <label className="label">Upload file or image</label>
        <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} />
        {selectedFile ? <small>Selected: {selectedFile.name}</small> : <small>No file selected</small>}

        <button className="ghost" onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}>
          {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
        </button>
        <button className="danger" onClick={clearChat}>
          Clear chat
        </button>
      </aside>

      <main className="chat">
        <div className="messages">
          {messages.length === 0 ? (
            <div className="empty">
              Ask anything: coding, school work, business ideas, emails, math, motivation, support.
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`bubble ${msg.role}`}>
                <strong>{msg.role === "user" ? "You" : "Harry bot"}</strong>
                <p>{msg.content}</p>
              </div>
            ))
          )}
          {isLoading ? <div className="typing">Harry bot is thinking...</div> : null}
          <div ref={endRef} />
        </div>

        <div className="composer">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Type your message..."
            rows={2}
          />
          <div className="actions">
            <button onClick={toggleListening} disabled={!canUseSpeechInput}>
              {isListening ? "Stop Voice" : "Voice Input"}
            </button>
            <button onClick={sendMessage} disabled={isLoading}>
              Send
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
