import { ArrowUp, BookOpen, RotateCcw, Sparkles } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { pigmentVar } from "@/lib/pigments";
import { useLibrary } from "@/state/LibraryContext";
import { useUi } from "@/state/UiContext";
import type { AskAnswer, Link } from "@/types";

/**
 * "Ask your library": type a question, get an answer written only from your saved
 * links, with numbered citations you can tap to open the link they came from.
 *
 * The newest question sits right under the box you type in, so you never have to
 * scroll to see the answer (on a phone the keyboard covers the bottom of the screen).
 */

interface Turn {
  id: number;
  question: string;
  status: "thinking" | "done" | "error";
  result?: AskAnswer;
  error?: string;
}

// Kept outside the component so the conversation survives switching tabs and coming back
let savedTurns: Turn[] = [];
let nextId = 1;

const EXAMPLES = [
  "What have I saved about cooking dinner fast?",
  "Which videos did I want to watch?",
  "Summarise what I've saved on design",
  "Anything about learning to code?",
];

type Availability = "checking" | "ready" | "no-llm";

export function AskPage() {
  const { ask } = useLibrary();
  const [turns, setTurns] = useState<Turn[]>(savedTurns);
  const [question, setQuestion] = useState("");
  const [availability, setAvailability] = useState<Availability>("checking");
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    savedTurns = turns;
  }, [turns]);

  // Is a language model set up on the server? If not, explain how instead of failing on every question.
  useEffect(() => {
    api<{ llm: { model: string } | null }>("/ai/status")
      .then((s) => setAvailability(s.llm ? "ready" : "no-llm"))
      .catch(() => setAvailability("ready")); // let the question itself report the problem
  }, []);

  const busy = turns.some((t) => t.status === "thinking");

  const submit = async (text: string) => {
    const q = text.trim();
    if (q.length < 3 || busy) return;
    const id = nextId++;
    setTurns((all) => [{ id, question: q, status: "thinking" }, ...all]);
    setQuestion("");
    try {
      const result = await ask(q);
      setTurns((all) => all.map((t) => (t.id === id ? { ...t, status: "done", result } : t)));
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Something went wrong. Try again.";
      if (err instanceof ApiError && err.code === "llm_not_configured") setAvailability("no-llm");
      setTurns((all) => all.map((t) => (t.id === id ? { ...t, status: "error", error: message } : t)));
    }
  };

  const retry = (turn: Turn) => {
    setTurns((all) => all.filter((t) => t.id !== turn.id));
    void submit(turn.question);
  };

  return (
    <div className="mx-auto max-w-[760px]">
      <div className="mb-6 px-1 sm:mb-8">
        <h1 className="headline text-[40px] sm:text-[64px]">Ask your library</h1>
        <p className="mt-3 max-w-[55ch] text-[15.5px] font-medium text-ink-soft">
          Answers come only from links you've saved. Tap a number to open the link it came from.
        </p>
      </div>

      {availability === "no-llm" ? (
        <SetupNeeded />
      ) : (
        <form
          className="brutal flex items-end gap-2 rounded-[14px] bg-sheet p-2 pl-4 focus-within:shadow-[6px_6px_0_#000]"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(question);
          }}
        >
          <textarea
            ref={input}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              // Enter asks; Shift+Enter adds a new line
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit(question);
              }
            }}
            rows={2}
            maxLength={500}
            placeholder="What did I save about…"
            aria-label="Your question"
            className="field-sizing-content max-h-48 min-h-[52px] w-full resize-none bg-transparent py-2.5 text-[16px] font-medium outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={busy || question.trim().length < 3}
            aria-label="Ask"
            className="brutal-sm pressable-sm grid size-11 shrink-0 place-items-center rounded-[10px] bg-marigold disabled:cursor-not-allowed disabled:bg-slate disabled:shadow-none disabled:transform-none"
          >
            <ArrowUp size={22} strokeWidth={3} />
          </button>
        </form>
      )}

      {turns.length === 0 && availability !== "no-llm" && (
        <section className="mt-8" aria-label="Example questions">
          <h2 className="px-1 text-[14px] font-extrabold">Try asking</h2>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {EXAMPLES.map((q, i) => (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => void submit(q)}
                  className="brutal-sm pressable-sm rounded-full px-3.5 py-2 text-left text-[14px] font-bold"
                  style={{ backgroundColor: pigmentVar[(["lagoon", "rose", "moss", "cobalt"] as const)[i]] }}
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ol className="mt-8 space-y-8" aria-label="Answers" aria-live="polite">
        {turns.map((turn) => (
          <li key={turn.id}>
            <TurnView turn={turn} onRetry={() => retry(turn)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function TurnView({ turn, onRetry }: { turn: Turn; onRetry: () => void }) {
  return (
    <article className="animate-rise">
      <p className="ml-auto w-fit max-w-[85%] rounded-[12px] rounded-br-[3px] bg-ink px-4 py-2.5 text-[15px] font-semibold text-sheet">
        {turn.question}
      </p>

      <div
        className={cn(
          "brutal mt-3 rounded-[14px] rounded-tl-[3px] p-4 sm:p-5",
          turn.status === "error" ? "bg-brick" : "bg-sheet",
        )}
      >
        {turn.status === "thinking" && (
          <p className="flex items-center gap-2 text-[15px] font-bold">
            <BookOpen size={18} strokeWidth={2.5} className="animate-pulse" />
            Reading your links…
          </p>
        )}

        {turn.status === "error" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[15px] font-bold">{turn.error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="brutal-sm pressable-sm inline-flex items-center gap-1.5 rounded-[9px] bg-sheet px-3 py-1.5 text-[14px] font-bold"
            >
              <RotateCcw size={15} strokeWidth={2.75} />
              Ask again
            </button>
          </div>
        )}

        {turn.status === "done" && turn.result && <AnswerView result={turn.result} />}
      </div>
    </article>
  );
}

function AnswerView({ result }: { result: AskAnswer }) {
  const byNumber = new Map(result.sources.map((s) => [s.n, s.link]));
  const cited = result.cited.map((n) => ({ n, link: byNumber.get(n)! })).filter((s) => s.link);
  const others = result.sources.filter((s) => !result.cited.includes(s.n));

  return (
    <>
      <p className="whitespace-pre-line text-[16px] leading-[1.6]">{withCitations(result.answer, byNumber)}</p>

      {cited.length > 0 && (
        <section className="mt-5 border-t-2 border-ink pt-4" aria-label="Sources">
          <h3 className="text-[13.5px] font-extrabold">Sources</h3>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {cited.map((s) => (
              <li key={s.n}>
                <SourceRow n={s.n} link={s.link} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <details className="mt-4 text-[13.5px]">
          <summary className="cursor-pointer font-bold text-ink-soft">
            Also read, but not used ({others.length})
          </summary>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {others.map((s) => (
              <li key={s.n}>
                <SourceRow n={s.n} link={s.link} quiet />
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/** Turns "Bake it twice [2]." into text with a tappable [2] that opens the link. */
function withCitations(text: string, links: Map<number, Link>): ReactNode[] {
  const parts = text.split(/(\[\d+(?:\s*,\s*\d+)*\])/g);
  return parts.map((part, i) => {
    const group = /^\[(\d+(?:\s*,\s*\d+)*)\]$/.exec(part);
    if (!group) return <Fragment key={i}>{part}</Fragment>;
    const numbers = group[1].split(",").map((n) => Number(n.trim()));
    return (
      <Fragment key={i}>
        {numbers.map((n) => {
          const link = links.get(n);
          return link ? <CitationChip key={n} n={n} link={link} /> : null;
        })}
      </Fragment>
    );
  });
}

function CitationChip({ n, link }: { n: number; link: Link }) {
  const { openLink } = useUi();
  const { collectionById } = useLibrary();
  const collection = collectionById(link.collectionId);
  return (
    <button
      type="button"
      onClick={() => openLink(link.id)}
      title={link.title}
      aria-label={`Source ${n}: ${link.title}`}
      className="pressable-sm mx-0.5 inline-grid h-[22px] min-w-[22px] -translate-y-px place-items-center rounded-[6px] border-2 border-ink px-1 align-middle text-[12px] font-extrabold leading-none shadow-[1.5px_1.5px_0_#000]"
      style={{ backgroundColor: collection ? pigmentVar[collection.color] : "var(--color-marigold)" }}
    >
      {n}
    </button>
  );
}

function SourceRow({ n, link, quiet }: { n: number; link: Link; quiet?: boolean }) {
  const { openLink } = useUi();
  const { collectionById } = useLibrary();
  const collection = collectionById(link.collectionId);
  return (
    <button
      type="button"
      onClick={() => openLink(link.id)}
      className={cn(
        "flex w-full items-center gap-3 rounded-[10px] p-2 text-left",
        quiet ? "border-2 border-dashed border-ink hover:bg-paper/60" : "brutal-sm pressable-sm bg-sheet",
      )}
    >
      <span
        className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[7px] border-2 border-ink text-[16px] font-extrabold"
        style={{ backgroundColor: collection ? pigmentVar[collection.color] : "var(--color-slate)" }}
      >
        {link.thumbnailUrl ? (
          <img src={link.thumbnailUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          link.domain.charAt(0).toUpperCase()
        )}
        <span className="absolute left-0 top-0 rounded-br-[5px] border-b-2 border-r-2 border-ink bg-sheet px-1 text-[10.5px] font-extrabold leading-[14px]">
          {n}
        </span>
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 text-[13.5px] font-bold leading-snug">{link.title}</span>
        <span className="block truncate text-[12px] text-muted">{link.siteName ?? link.domain}</span>
      </span>
    </button>
  );
}

function SetupNeeded(): ReactNode {
  return (
    <section className="brutal rounded-[14px] bg-sheet p-5">
      <h2 className="flex items-center gap-2 text-[18px] font-extrabold">
        <Sparkles size={19} strokeWidth={2.5} />
        Connect a language model to start asking
      </h2>
      <p className="mt-2 max-w-[60ch] text-[15px] text-ink-soft">
        Asking needs an AI model to write the answer. Google Gemini has a free tier: create a key at
        aistudio.google.com, put these lines in <code className="font-bold">server/.env</code>, then restart{" "}
        <code className="font-bold">npm run dev</code>.
      </p>
      <pre className="mt-3 overflow-x-auto rounded-[9px] border-2 border-ink bg-paper p-3 text-[13px] font-semibold">
        {`LLM_API_KEY=your-key-here
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
LLM_MODEL=gemini-3.5-flash-lite
LLM_REASONING_EFFORT=low`}
      </pre>
    </section>
  );
}
