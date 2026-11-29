import { useEffect, useState } from "react";
import { Bot, Mic, Send, Sparkles, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/lib/grozi-state";
import { Card, PageHead } from "@/components/grozi/shared-ui";
import { LanguageSelector } from "@/components/grozi/language-selector";
import { useLanguage } from "@/lib/language";

/** Database-grounded AI business copilot with voice read-aloud and structured response formatting. */
export function AssistantPage() {
  const { activeBusiness, chatHistory, askCopilot } = useWorkspace();
  const { language } = useLanguage();
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const send = async (prompt = text) => {
    const clean = prompt.trim();
    if (!clean || thinking) return;
    setText("");
    setThinking(true);
    try {
      await askCopilot(clean);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reach Grozi AI.");
    } finally {
      setThinking(false);
    }
  };

  const quickPrompts = [
    "Which products should I reorder today?",
    "What products are approaching expiry?",
    "Which products are not selling?",
    "How much inventory value is at risk?",
    "What were my best-selling products this week?",
    "How is my store performing?",
  ];

  const startVoiceInput = () => {
    type BrowserSpeechRecognition = {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      start: () => void;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
    };
    const SpeechRecognition =
      (
        window as typeof window & {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).SpeechRecognition ??
      (window as typeof window & { webkitSpeechRecognition?: new () => BrowserSpeechRecognition })
        .webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.info("Voice input is not supported by this browser. Type your question instead.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language.locale;
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      setText(event.results[0]?.[0]?.transcript ?? "");
    };
    recognition.onerror = () =>
      toast.error("Voice input could not be captured. Please try typing your question.");
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const speak = (content: string) => {
    const cleanText = content.replace(/\s+/g, " ").trim().slice(0, 600);
    if (!cleanText) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.info("Voice playback is not supported by this browser.");
      return;
    }

    const synth = window.speechSynthesis;
    const wasActive = synth.speaking || synth.pending;
    if (wasActive) {
      synth.cancel();
    }

    const startUtterance = () => {
      try {
        synth.resume();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = language.locale;
        utterance.rate = speechRate;
        const voices = synth.getVoices();
        const matchingVoice =
          voices.find((voice) => voice.lang.toLowerCase() === language.locale.toLowerCase()) ??
          voices.find((voice) =>
            voice.lang.toLowerCase().startsWith(language.code.toLowerCase()),
          ) ??
          voices.find((voice) => voice.default);
        if (matchingVoice) utterance.voice = matchingVoice;
        utterance.onend = () => setSpeaking(false);
        utterance.onerror = (event) => {
          setSpeaking(false);
          const errCode = (event as SpeechSynthesisErrorEvent | undefined)?.error;
          if (errCode === "canceled" || errCode === "interrupted") return;
          // Retry once with default browser voice if a regional locale voice failed
          if (matchingVoice && errCode === "voice-unavailable") {
            const fallback = new SpeechSynthesisUtterance(cleanText);
            fallback.rate = speechRate;
            fallback.onend = () => setSpeaking(false);
            fallback.onerror = () => setSpeaking(false);
            setSpeaking(true);
            synth.speak(fallback);
            return;
          }
          toast.info(
            "Browser speech synthesis is unavailable right now. Use Voice Advisor for server audio.",
          );
        };
        setSpeaking(true);
        synth.speak(utterance);
      } catch {
        setSpeaking(false);
        toast.info("Voice playback is unavailable in this browser.");
      }
    };

    if (wasActive) {
      window.setTimeout(startUtterance, 50);
    } else {
      startUtterance();
    }
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  return (
    <div>
      <PageHead eyebrow="Database-grounded AI copilot" title="Ask Grozi AI">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-deep">
            <Sparkles size={13} /> Connected to {activeBusiness.name}
          </span>
          <LanguageSelector />
        </div>
      </PageHead>

      <Card className="flex min-h-[580px] flex-col">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <span className="grid size-10 place-items-center rounded-xl brand-gradient text-white">
            <Bot size={19} />
          </span>
          <div>
            <h2 className="font-bold text-brand-ink">Grozi AI Copilot</h2>
            <p className="text-xs text-brand-green">
              ●{" "}
              {thinking
                ? "Analyzing live store metrics…"
                : "Grounded in your real inventory, batches & sales"}
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto py-5" aria-live="polite">
          {chatHistory.map((message, index) => (
            <div
              key={message.id ?? index}
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-6 ${
                message.who === "ai"
                  ? "bg-brand-soft/65 text-brand-ink"
                  : "ml-auto bg-primary text-primary-foreground"
              }`}
            >
              {message.who === "ai" ? <FormattedCopilotText text={message.text} /> : message.text}
              {message.who === "ai" && (
                <div className="mt-3 flex items-center gap-2 border-t border-primary/10 pt-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-primary"
                    onClick={() => speak(message.text)}
                    disabled={speaking}
                  >
                    <Volume2 size={13} /> Read aloud
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={thinking}
              className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
              onClick={() => void send(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="mt-4 flex gap-2"
        >
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask about reorders, expiry risk, dead stock, or sales…"
            aria-label="Ask Grozi AI"
          />
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={thinking || listening}
            onClick={startVoiceInput}
            aria-label="Use voice input"
            title="Use voice input"
          >
            <Mic size={16} className={listening ? "animate-pulse text-primary" : ""} />
          </Button>
          <Button type="submit" size="icon" disabled={thinking} aria-label="Send message">
            <Send size={16} />
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className={listening ? "font-semibold text-primary" : ""}>
            {listening
              ? "Listening… speak now"
              : "Voice uses browser speech recognition when available."}
          </span>
          <label className="ml-auto flex items-center gap-1.5">
            Speech speed
            <select
              id="speech-rate"
              name="speechRate"
              aria-label="Speech playback rate"
              value={speechRate}
              onChange={(event) => setSpeechRate(Number(event.target.value))}
              className="h-7 rounded-md border border-border bg-card px-1 text-xs"
            >
              <option value={0.8}>0.8×</option>
              <option value={1}>1×</option>
              <option value={1.2}>1.2×</option>
            </select>
          </label>
          {speaking && (
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={stopSpeaking}>
              <Square size={12} /> Stop
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function FormattedCopilotText({ text }: { text: string }) {
  const cleaned = text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s*(.+)$/gm, "$1:")
    .replace(/\*{2,}/g, "");
  const lines = cleaned.split(/\r?\n/);

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (/^[•\-*]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="font-bold text-primary">•</span>
              <span>{trimmed.replace(/^[•\-*]\s+/, "")}</span>
            </div>
          );
        }
        if (/^[A-Za-z0-9\s/&-]{3,48}:$/.test(trimmed)) {
          return (
            <p key={i} className="pt-1 font-bold text-brand-ink">
              {trimmed}
            </p>
          );
        }
        return <p key={i}>{trimmed}</p>;
      })}
    </div>
  );
}
