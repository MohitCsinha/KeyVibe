import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Lock,
  Search,
  X,
} from 'lucide-react';
import { MangaCipherDrawer } from './components/MangaCipherDrawer';
import { detectSearchMode, parseCipherFromUrl } from './utils/crypto';
import {
  decodeKeypadToText,
  encodeTextToKeypad,
  TranslationResult,
} from './utils/keypad';

async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

const SAMPLE_ITEMS = [
  { label: '4433555555666', value: '4433555555666' },
  { label: 'HELLO', value: 'HELLO' },
  { label: '444.0.555.666.888.33.0.999.666.88', value: '444.0.555.666.888.33.0.999.666.88' },
];

export default function App() {
  const [query, setQuery] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return parseCipherFromUrl(window.location.hash, window.location.search) ?? '';
  });
  const [copied, setCopied] = useState<boolean>(false);
  const [encryptOpen, setEncryptOpen] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  const detectedMode = useMemo(() => detectSearchMode(query), [query]);

  const translation: TranslationResult = useMemo(() => {
    if (detectedMode === 'num2text') {
      return decodeKeypadToText(query);
    }
    if (detectedMode === 'text2num') {
      return encodeTextToKeypad(query, 'none');
    }
    return {
      output: '',
      tokens: [],
      errors: [],
      hasLettersInNumMode: false,
      isEmpty: true,
    };
  }, [detectedMode, query]);

  const handleQueryChange = useCallback((nextValue: string) => {
    setQuery(nextValue);
    setCopied(false);
    if (!nextValue.trim()) {
      setEncryptOpen(false);
    }
  }, []);

  const handleClear = useCallback(() => {
    setQuery('');
    setCopied(false);
    setEncryptOpen(false);
    if (typeof window !== 'undefined' && (window.location.hash || window.location.search)) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    inputRef.current?.focus();
  }, []);

  const handleCopyResult = useCallback(async () => {
    if (!translation.output) return;
    const ok = await copyTextSafely(translation.output);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  }, [translation.output]);

  const handleSwapIntoBar = useCallback(() => {
    if (!translation.output) return;
    setQuery(translation.output);
    setCopied(false);
    setEncryptOpen(false);
    inputRef.current?.focus();
  }, [translation.output]);

  const handleLoadIntoBar = useCallback((value: string) => {
    setQuery(value);
    setCopied(false);
    setEncryptOpen(false);
    inputRef.current?.focus();
  }, []);

  const modeLabel =
    detectedMode === 'num2text'
      ? 'NUM → TXT'
      : detectedMode === 'text2num'
      ? 'TXT → NUM'
      : detectedMode === 'cipher'
      ? 'ENCRYPTED CIPHER'
      : 'AUTO DETECT';

  const encryptSource =
    detectedMode === 'num2text' && translation.output
      ? translation.output
      : query;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 sm:py-14 overflow-hidden">
      {/* Subtle manga speedlines radiating behind the hero */}
      <div
        aria-hidden="true"
        className="manga-speedlines pointer-events-none absolute inset-0"
      />

      <main className="relative z-10 flex w-full max-w-2xl flex-col items-center gap-6">
        {/* Bold Manga Masthead */}
        <header className="flex flex-col items-center text-center">
          <div className="manga-stamp mb-2 inline-block border-[3px] border-[#0a0a0c] bg-[#0a0a0c] px-5 py-1.5 shadow-[5px_5px_0_0_#e11d48]">
            <h1 className="font-manga text-5xl sm:text-6xl tracking-wider text-white leading-none">
              KEYVIBE
            </h1>
          </div>
          <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-sm sm:text-base font-bold text-[#0a0a0c]">
            <span className="whitespace-nowrap">Type numbers for text</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Type text for numbers</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="whitespace-nowrap">Paste KVX1 to decrypt</span>
          </p>
        </header>

        {/* The ONLY Input: Smart Manga Search Bar */}
        <div className="w-full">
          <label htmlFor="manga-search-input" className="sr-only">
            Enter keypad numbers, text, or encrypted KVX1 message
          </label>
          <div className="manga-panel flex items-center gap-2 bg-white px-3.5 py-2 sm:px-4 sm:py-2.5 focus-within:ring-4 focus-within:ring-[#e11d48]/25">
            <Search
              className="h-5 w-5 shrink-0 text-[#0a0a0c]"
              strokeWidth={2.5}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="manga-search-input"
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="4433555555666   or   HELLO   or   KVX1..."
              spellCheck={false}
              autoComplete="off"
              autoFocus
              className={`min-h-[48px] w-full bg-transparent text-lg sm:text-xl font-bold text-[#0a0a0c] placeholder:text-neutral-400 placeholder:font-semibold focus:outline-none ${
                detectedMode === 'num2text' || detectedMode === 'cipher'
                  ? 'font-mono tracking-wide tabular-nums'
                  : 'font-sans'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search bar"
                className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#0a0a0c] bg-[#f4f1ea] text-[#0a0a0c] transition-colors hover:bg-[#0a0a0c] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Manga Speech-Bubble Result Panel */}
        {detectedMode !== 'empty' && (
          <section
            aria-live="polite"
            data-testid="manga-result-panel"
            className={`manga-panel relative mt-3 w-full p-5 sm:p-6 speech-tail ${
              detectedMode === 'cipher' ? 'bg-[#fff1f2] speech-tail-red' : 'bg-white'
            }`}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold tracking-wide">
              <span
                className={
                  detectedMode === 'cipher'
                    ? 'font-manga text-base tracking-wider text-[#e11d48]'
                    : 'text-[#0a0a0c]'
                }
              >
                {modeLabel}
              </span>

              {detectedMode !== 'cipher' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyResult}
                    disabled={!translation.output}
                    className="manga-btn inline-flex min-h-[36px] items-center gap-1.5 bg-[#f4f1ea] px-3 py-1.5 text-xs font-extrabold text-[#0a0a0c] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSwapIntoBar}
                    disabled={!translation.output}
                    className="manga-btn inline-flex min-h-[36px] items-center gap-1.5 bg-white px-3 py-1.5 text-xs font-extrabold text-[#0a0a0c] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Swap</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEncryptOpen((open) => !open)}
                    className={`manga-btn inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 ${
                      encryptOpen
                        ? 'bg-[#0a0a0c] text-white'
                        : 'bg-[#e11d48] text-white'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{encryptOpen ? 'Hide Lock' : 'Encrypt'}</span>
                  </button>
                </div>
              )}
            </div>

            {detectedMode === 'cipher' ? (
              <div>
                <p className="font-mono text-xs sm:text-sm font-semibold text-neutral-700 break-all">
                  {query.trim().length > 68
                    ? `${query.trim().slice(0, 68)}…`
                    : query.trim()}
                </p>
                <MangaCipherDrawer
                  mode="decrypt"
                  sourceText={query}
                  onLoadIntoBar={handleLoadIntoBar}
                  onCopyText={copyTextSafely}
                />
              </div>
            ) : (
              <>
                <p
                  data-testid="search-result-output"
                  className={`min-h-[44px] break-words leading-tight text-[#0a0a0c] ${
                    detectedMode === 'num2text'
                      ? 'font-sans text-3xl sm:text-4xl font-extrabold tracking-tight'
                      : 'font-mono text-2xl sm:text-3xl font-bold tracking-wider break-all tabular-nums'
                  }`}
                >
                  {translation.output}
                </p>

                {translation.errors.length > 0 && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 border-[2.5px] border-[#0a0a0c] bg-[#fff1f2] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#9f1239]"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-1">
                      {translation.errors.map((err, i) => (
                        <p key={i}>{err}</p>
                      ))}
                    </div>
                  </div>
                )}

                {encryptOpen && (
                  <MangaCipherDrawer
                    mode="encrypt"
                    sourceText={encryptSource}
                    onLoadIntoBar={handleLoadIntoBar}
                    onCopyText={copyTextSafely}
                    onClose={() => setEncryptOpen(false)}
                  />
                )}
              </>
            )}
          </section>
        )}

        {/* Quiet inline quick-try line (zero extra boxes or clutter) */}
        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-bold text-neutral-700">
          <span>Try:</span>
          {SAMPLE_ITEMS.map((item, idx) => (
            <span key={item.value} className="inline-flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleLoadIntoBar(item.value)}
                className="font-mono underline decoration-2 underline-offset-4 transition-colors hover:text-[#e11d48] cursor-pointer"
              >
                {item.label}
              </button>
              {idx < SAMPLE_ITEMS.length - 1 && (
                <span aria-hidden="true" className="text-neutral-400">
                  ·
                </span>
              )}
            </span>
          ))}
        </footer>
      </main>
    </div>
  );
}
