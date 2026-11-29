import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AudioLines, Globe2, Mic, MicOff, RotateCcw, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, PageHead } from "@/components/grozi/shared-ui";
import { groziApi } from "@/lib/grozi-api";
import { useWorkspace } from "@/lib/grozi-state";

type VoiceLanguage = {
  code: string;
  bcp47: string;
  name: string;
  nativeLabel: string;
  briefingPrompt: string;
};

const VOICE_LANGUAGES: VoiceLanguage[] = [
  {
    code: "hi",
    bcp47: "hi-IN",
    name: "Hindi",
    nativeLabel: "हिन्दी (Hindi)",
    briefingPrompt: "Meri dukaan ka aaj ka haal aur munafa badhane ki salah dijiye.",
  },
  {
    code: "mr",
    bcp47: "mr-IN",
    name: "Marathi",
    nativeLabel: "मराठी (Marathi)",
    briefingPrompt: "Mazya dukanachi aajchi sthiti ani vikri vadhavnyasathi upay sanga.",
  },
  {
    code: "ta",
    bcp47: "ta-IN",
    name: "Tamil",
    nativeLabel: "தமிழ் (Tamil)",
    briefingPrompt: "En kadaiyin indraiya nilaimai matrum laabam athigarikka aalosanai sollungal.",
  },
  {
    code: "te",
    bcp47: "te-IN",
    name: "Telugu",
    nativeLabel: "తెలుగు (Telugu)",
    briefingPrompt: "Naa dukanam ee roju paristhiti mariyu labham penchadaniki salahaa cheppandi.",
  },
  {
    code: "kn",
    bcp47: "kn-IN",
    name: "Kannada",
    nativeLabel: "ಕನ್ನಡ (Kannada)",
    briefingPrompt: "Nanna angadiya ivattina sthiti mattu vyapara hecchisalu salahayannu needi.",
  },
  {
    code: "bn",
    bcp47: "bn-IN",
    name: "Bengali",
    nativeLabel: "বাংলা (Bengali)",
    briefingPrompt: "Amar dokaner ajker obostha ebong byabsha baranor poramorsho din.",
  },
  {
    code: "gu",
    bcp47: "gu-IN",
    name: "Gujarati",
    nativeLabel: "ગુજરાતી (Gujarati)",
    briefingPrompt: "Mari dukanni aajni sthiti ane dhandho vadharvani salah aapo.",
  },
  {
    code: "ml",
    bcp47: "ml-IN",
    name: "Malayalam",
    nativeLabel: "മലയാളം (Malayalam)",
    briefingPrompt: "Ente kadayude innathe avasthayum vyaparam valarthanulla upadeshavum tharu.",
  },
  {
    code: "pa",
    bcp47: "pa-IN",
    name: "Punjabi",
    nativeLabel: "ਪੰਜਾਬੀ (Punjabi)",
    briefingPrompt: "Meri dukaan di aaj di halat te munafa vadhaun di salah do.",
  },
  {
    code: "en",
    bcp47: "en-IN",
    name: "English",
    nativeLabel: "English (India)",
    briefingPrompt: "Give me today's store briefing and top action to grow profit.",
  },
];

type VoicePhase = "idle" | "listening" | "processing" | "speaking";

/**
 * Dedicated Voice-Only Multilingual Regional Business Growth Advisor.
 * Strictly voice-in & voice-out (zero text input box or text chat wall).
 */
export function VoiceAdvisorPage() {
  const { activeBusiness, products, sales, expiryRisks, deadStock } = useWorkspace();
  const [selectedLang, setSelectedLang] = useState<VoiceLanguage>(VOICE_LANGUAGES[0]!);
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null);
  const [lastSpeechText, setLastSpeechText] = useState<string>("");
  const [showCaptions, setShowCaptions] = useState(false);
  const [recentTurns, setRecentTurns] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopAllAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (phase === "speaking") setPhase("idle");
  };

  const buildStorePayload = () => {
    const totalStockValue = +products.reduce((s, p) => s + p.stock * p.cost, 0).toFixed(2);
    const lowStockItems = products.filter((p) => p.stock <= p.minStock);
    const expiredBatchCount = expiryRisks.filter((e) => e.severity === "expired").length;
    const nearExpiry7dCount = expiryRisks.filter(
      (e) => e.canSellOrPromote && e.daysRemaining <= 7,
    ).length;
    const expiryValueAtRisk = +expiryRisks
      .reduce((s, e) => s + e.purchaseValueAtRisk, 0)
      .toFixed(2);
    const revenueLast30Days = +sales.reduce((s, x) => s + x.totalAmount, 0).toFixed(2);
    const grossProfitLast30Days = +sales.reduce((s, x) => s + x.grossProfit, 0).toFixed(2);

    const salesByProd = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const s of sales) {
      for (const item of s.items) {
        const cur = salesByProd.get(item.productName) ?? {
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        cur.qty += item.quantity;
        cur.revenue += item.lineTotal;
        salesByProd.set(item.productName, cur);
      }
    }
    const topSellers = [...salesByProd.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 4);

    return {
      businessName: activeBusiness.name,
      city: activeBusiness.city || "Bengaluru",
      metrics: {
        totalProducts: products.length,
        totalStockValue,
        lowStockCount: lowStockItems.length,
        expiredBatchCount,
        nearExpiry7dCount,
        expiryValueAtRisk,
        revenueLast30Days,
        grossProfitLast30Days,
      },
      lowStockItems: lowStockItems.map((p) => ({
        name: p.name,
        stock: p.stock,
        minStock: p.minStock,
      })),
      expiryItems: expiryRisks
        .filter((e) => e.canSellOrPromote)
        .slice(0, 5)
        .map((e) => ({
          productName: e.productName,
          daysRemaining: e.daysRemaining,
          quantityAtRisk: e.quantityAtRisk,
          recommendedDiscountPct: e.recommendedDiscountPct,
        })),
      deadStockItems: deadStock.slice(0, 4).map((d) => ({
        productName: d.productName,
        capitalTiedUp: d.capitalTiedUp,
      })),
      topSellers,
    };
  };

  const speakResponse = async (speechText: string, lang: VoiceLanguage) => {
    setLastSpeechText(speechText);
    setPhase("speaking");
    try {
      const mp3Blob = await groziApi.synthesizeVoiceTts(speechText, lang.code);
      const url = URL.createObjectURL(mp3Blob);
      if (lastAudioUrl) URL.revokeObjectURL(lastAudioUrl);
      setLastAudioUrl(url);

      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setPhase("idle");
      audio.onerror = () => speakWithBrowserTts(speechText, lang);
      await audio.play();
    } catch {
      speakWithBrowserTts(speechText, lang);
    }
  };

  const speakWithBrowserTts = (speechText: string, lang: VoiceLanguage) => {
    const cleanText = speechText.replace(/\s+/g, " ").trim().slice(0, 600);
    if (!cleanText || typeof window === "undefined" || !("speechSynthesis" in window)) {
      setPhase("idle");
      return;
    }
    const synth = window.speechSynthesis;
    const wasActive = synth.speaking || synth.pending;
    if (wasActive) synth.cancel();

    const startSpeech = () => {
      try {
        synth.resume();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = lang.bcp47;
        const voices = synth.getVoices();
        const match =
          voices.find((v) => v.lang.toLowerCase() === lang.bcp47.toLowerCase()) ??
          voices.find((v) => v.lang.toLowerCase().startsWith(lang.code.toLowerCase())) ??
          voices.find((v) => v.default);
        if (match) utterance.voice = match;
        utterance.onend = () => setPhase("idle");
        utterance.onerror = () => setPhase("idle");
        synth.speak(utterance);
      } catch {
        setPhase("idle");
      }
    };

    if (wasActive) {
      window.setTimeout(startSpeech, 50);
    } else {
      startSpeech();
    }
  };

  const runVoiceAdvisorQuery = async (spokenQuery: string, lang = selectedLang) => {
    setPhase("processing");
    try {
      const payload = {
        ...buildStorePayload(),
        spokenQuery,
        languageCode: lang.code,
        languageName: lang.name,
        recentTurns: recentTurns.slice(-4),
      };
      const res = await groziApi.askVoiceAdvisorServer(payload);
      setRecentTurns((prev) => [
        ...prev.slice(-4),
        { role: "user", content: spokenQuery },
        { role: "assistant", content: res.speechText },
      ]);
      await speakResponse(res.speechText, lang);
    } catch (err) {
      setPhase("idle");
      toast.error(err instanceof Error ? err.message : "Voice advisor could not respond.");
    }
  };

  const startBrowserSpeechFallback = () => {
    type BrowserSpeechRecognition = {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      start: () => void;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
    };
    const SR =
      (
        window as typeof window & {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).SpeechRecognition ??
      (window as typeof window & { webkitSpeechRecognition?: new () => BrowserSpeechRecognition })
        .webkitSpeechRecognition;
    if (!SR) {
      setPhase("idle");
      toast.error("Microphone access or Speech Recognition is required.");
      return;
    }
    const rec = new SR();
    rec.lang = selectedLang.bcp47;
    rec.interimResults = false;
    rec.continuous = false;
    let captured = "";
    rec.onresult = (e) => {
      captured = e.results[0]?.[0]?.transcript ?? "";
    };
    rec.onerror = () => {
      setPhase("idle");
      toast.error("Could not capture speech. Try a quick voice briefing button below.");
    };
    rec.onend = () => {
      if (captured.trim()) {
        void runVoiceAdvisorQuery(captured);
      } else {
        setPhase("idle");
      }
    };
    setPhase("listening");
    rec.start();
  };

  const toggleMicRecording = async () => {
    stopAllAudio();

    if (phase === "listening" && recorderRef.current) {
      recorderRef.current.stop();
      return;
    }
    if (phase !== "idle") return;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (audioBlob.size < 400) {
          setPhase("idle");
          toast.info("Recording was too short. Tap the mic and speak clearly.");
          return;
        }
        setPhase("processing");
        try {
          const transcript = await groziApi.transcribeVoiceAudio(audioBlob, selectedLang.code);
          if (!transcript.trim()) {
            setPhase("idle");
            toast.info("Could not hear speech clearly. Please try again.");
            return;
          }
          await runVoiceAdvisorQuery(transcript);
        } catch (err) {
          setPhase("idle");
          toast.error(err instanceof Error ? err.message : "Speech recognition failed.");
        }
      };

      setPhase("listening");
      recorder.start();
    } catch {
      startBrowserSpeechFallback();
    }
  };

  const replayLast = () => {
    if (!lastSpeechText) return;
    if (lastAudioUrl) {
      stopAllAudio();
      const audio = new Audio(lastAudioUrl);
      audioRef.current = audio;
      setPhase("speaking");
      audio.onended = () => setPhase("idle");
      void audio.play().catch(() => speakWithBrowserTts(lastSpeechText, selectedLang));
    } else {
      void speakResponse(lastSpeechText, selectedLang);
    }
  };

  const statusLabel =
    phase === "listening"
      ? `Listening in ${selectedLang.name}… Tap mic to finish`
      : phase === "processing"
        ? `Preparing ${selectedLang.name} guidance…`
        : phase === "speaking"
          ? `Speaking in ${selectedLang.name}…`
          : `Tap the microphone to talk in ${selectedLang.name}`;

  const voiceTopics = [
    {
      label: "Daily store briefing",
      prompt: selectedLang.briefingPrompt,
    },
    {
      label: "What to reorder",
      prompt: `In ${selectedLang.name}, tell me which products are low stock and what to reorder today.`,
    },
    {
      label: "Expiry rescue tips",
      prompt: `In ${selectedLang.name}, tell me which in-date items are near expiry and what rescue discount to offer on WhatsApp.`,
    },
    {
      label: "Grow weekly profit",
      prompt: `In ${selectedLang.name}, give me 2 practical ways to increase my weekly shop profit and clear slow stock.`,
    },
  ];

  return (
    <div>
      <PageHead eyebrow="Voice-only regional mentor" title="Bhasha Business Advisor">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-mint px-3 py-1.5 text-xs font-bold text-brand-green">
          <AudioLines size={14} /> Voice-only · Speaks {selectedLang.name}
        </span>
      </PageHead>

      <div className="grid gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <Card>
          <div className="flex items-center gap-2">
            <Globe2 className="text-primary" size={19} />
            <h2 className="font-bold text-brand-ink">Choose your speaking language</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Speak naturally and listen to tailored business growth guidance for{" "}
            {activeBusiness.name}. No typing or reading required.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {VOICE_LANGUAGES.map((lang) => {
              const active = lang.code === selectedLang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  disabled={phase === "listening" || phase === "processing"}
                  onClick={() => {
                    stopAllAudio();
                    setSelectedLang(lang);
                    setRecentTurns([]);
                    toast.success(`Voice advisor switched to ${lang.name}`);
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? "border-primary bg-brand-soft text-brand-deep"
                      : "border-border/70 bg-background text-muted-foreground hover:border-primary/35 hover:text-foreground"
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              );
            })}
          </div>

          <div className="mt-6 border-t border-border/70 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Tap for instant voice briefing
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {voiceTopics.map((topic) => (
                <Button
                  key={topic.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={phase === "listening" || phase === "processing"}
                  onClick={() => void runVoiceAdvisorQuery(topic.prompt, selectedLang)}
                  className="justify-start gap-2 rounded-xl text-xs"
                >
                  <Volume2 size={14} className="shrink-0 text-primary" />
                  <span className="truncate">{topic.label}</span>
                </Button>
              ))}
            </div>
          </div>
        </Card>

        <Card className="flex min-h-[460px] flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#efeaff,transparent_62%)] text-center">
          <div className="relative flex items-center justify-center">
            {phase === "listening" && (
              <motion.span
                animate={{ scale: [1, 1.45, 1], opacity: [0.45, 0.08, 0.45] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="absolute size-40 rounded-full bg-primary/25"
              />
            )}
            {phase === "speaking" && (
              <motion.span
                animate={{ scale: [1, 1.35, 1], opacity: [0.45, 0.12, 0.45] }}
                transition={{ repeat: Infinity, duration: 1.2 }}
                className="absolute size-40 rounded-full bg-brand-green/25"
              />
            )}
            <button
              type="button"
              onClick={() => void toggleMicRecording()}
              disabled={phase === "processing"}
              aria-label={statusLabel}
              className={`relative z-10 grid size-32 place-items-center rounded-full shadow-soft transition active:scale-95 ${
                phase === "listening"
                  ? "bg-red-500 text-white"
                  : phase === "speaking"
                    ? "bg-brand-green text-white"
                    : "brand-gradient text-white"
              } disabled:opacity-70`}
            >
              {phase === "listening" ? (
                <MicOff size={40} />
              ) : phase === "speaking" ? (
                <Volume2 size={40} />
              ) : (
                <Mic size={40} />
              )}
            </button>
          </div>

          <p className="display-font mt-8 text-lg font-bold text-brand-ink">{statusLabel}</p>
          <p className="mt-1.5 max-w-sm text-xs text-muted-foreground">
            Pure voice mode · Powered by Groq Whisper + {selectedLang.name} speech synthesis
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {phase === "speaking" && (
              <Button type="button" variant="outline" size="sm" onClick={stopAllAudio}>
                <Square size={14} /> Stop speaking
              </Button>
            )}
            {lastSpeechText && phase !== "speaking" && (
              <Button type="button" variant="outline" size="sm" onClick={replayLast}>
                <RotateCcw size={14} /> Replay last advice
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showCaptions}
              onClick={() => setShowCaptions((v) => !v)}
            >
              {showCaptions ? "Hide audio captions" : "Show audio captions"}
            </Button>
          </div>
          {showCaptions && (
            <div
              role="region"
              aria-live="polite"
              aria-label="Audio accessibility captions"
              className="mt-4 max-w-md rounded-xl border border-border/70 bg-card/90 px-4 py-3 text-left text-xs leading-5 text-brand-ink shadow-card"
            >
              <span className="block font-bold uppercase tracking-wider text-primary">
                Accessibility audio captions ({selectedLang.name})
              </span>
              <span className="mt-1 block text-muted-foreground">
                {lastSpeechText ||
                  "Tap the microphone or a briefing topic to hear spoken guidance."}
              </span>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
