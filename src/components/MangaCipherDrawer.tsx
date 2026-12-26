import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  Unlock,
  ArrowUpLeft,
  AlertTriangle,
} from 'lucide-react';
import {
  buildCipherShareUrl,
  decryptMessage,
  encryptMessage,
  generatePassphrase,
} from '../utils/crypto';
import { encodeTextToKeypad } from '../utils/keypad';

interface MangaCipherDrawerProps {
  mode: 'encrypt' | 'decrypt';
  sourceText: string;
  onLoadIntoBar: (value: string) => void;
  onCopyText: (text: string) => Promise<boolean>;
  onClose?: () => void;
}

export function MangaCipherDrawer({
  mode,
  sourceText,
  onLoadIntoBar,
  onCopyText,
  onClose,
}: MangaCipherDrawerProps) {
  const [passphrase, setPassphrase] = useState<string>('');
  const [showKey, setShowKey] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [cipherOutput, setCipherOutput] = useState<string>('');
  const [shareUrl, setShareUrl] = useState<string>('');
  const [decryptedOutput, setDecryptedOutput] = useState<string>('');
  const [copiedCipher, setCopiedCipher] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);
  const [copiedDecrypted, setCopiedDecrypted] = useState<boolean>(false);

  const handleGenerate = () => {
    const freshKey = generatePassphrase();
    setPassphrase(freshKey);
    setShowKey(true);
    setError(null);
  };

  const handleEncrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCipherOutput('');
    setShareUrl('');
    setCopiedLink(false);
    setBusy(true);
    try {
      const result = await encryptMessage(sourceText, passphrase);
      setCipherOutput(result);
      if (typeof window !== 'undefined') {
        setShareUrl(buildCipherShareUrl(window.location.href, result));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encryption failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDecryptedOutput('');
    setBusy(true);
    try {
      const plain = await decryptMessage(sourceText, passphrase);
      setDecryptedOutput(plain);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decryption failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (
    value: string,
    setter: (v: boolean) => void
  ) => {
    const ok = await onCopyText(value);
    if (ok) {
      setter(true);
      window.setTimeout(() => setter(false), 1800);
    }
  };

  const decryptedAsCode =
    decryptedOutput && /^[A-Za-z\s.,?!]+$/.test(decryptedOutput)
      ? encodeTextToKeypad(decryptedOutput, 'none').output
      : '';

  if (mode === 'decrypt') {
    return (
      <div className="mt-5 border-t-[2.5px] border-[#0a0a0c] pt-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Unlock className="h-4 w-4 text-[#e11d48]" aria-hidden="true" />
            <span className="font-sans text-sm font-extrabold text-[#0a0a0c]">
              AES-256 Decrypt
            </span>
          </div>
          <span className="font-mono text-[11px] font-semibold text-neutral-600">
            PBKDF2 · 250k rounds
          </span>
        </div>

        <form onSubmit={handleDecrypt} className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="decrypt-key-input" className="sr-only">
                Secret key to decrypt
              </label>
              <input
                id="decrypt-key-input"
                type={showKey ? 'text' : 'password'}
                value={passphrase}
                onChange={(e) => {
                  setPassphrase(e.target.value);
                  setError(null);
                }}
                placeholder="Enter secret key to unlock"
                autoComplete="off"
                className="w-full min-h-[46px] border-[2.5px] border-[#0a0a0c] bg-[#f4f1ea] px-3.5 pr-11 font-mono text-sm font-semibold text-[#0a0a0c] placeholder:text-neutral-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e11d48]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Hide secret key' : 'Show secret key'}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-[#0a0a0c] hover:text-[#e11d48] cursor-pointer"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={busy || !passphrase}
              className="manga-btn inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#e11d48] px-5 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Unlocking…' : 'Unlock'}</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 border-[2.5px] border-[#0a0a0c] bg-[#fff1f2] px-3.5 py-2.5 text-sm font-bold text-[#9f1239]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {decryptedOutput && (
            <div
              data-testid="decrypted-output"
              className="border-[2.5px] border-[#0a0a0c] bg-[#f4f1ea] p-4"
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-xs font-bold text-neutral-700">
                <span>UNLOCKED MESSAGE</span>
                <button
                  type="button"
                  onClick={() => handleCopy(decryptedOutput, setCopiedDecrypted)}
                  className="inline-flex min-h-[30px] items-center gap-1 underline decoration-2 underline-offset-2 hover:text-[#e11d48] cursor-pointer"
                >
                  {copiedDecrypted ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <p className="break-words text-xl sm:text-2xl font-extrabold text-[#0a0a0c]">
                {decryptedOutput}
              </p>
              {decryptedAsCode && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-[#0a0a0c]/30 pt-2.5 text-xs">
                  <span className="font-mono font-semibold text-neutral-700 break-all">
                    Keypad code: <strong className="text-[#0a0a0c]">{decryptedAsCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onLoadIntoBar(decryptedOutput)}
                    className="inline-flex items-center gap-1 font-bold underline decoration-2 underline-offset-2 hover:text-[#e11d48] cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Put in bar</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="mt-5 border-t-[2.5px] border-[#0a0a0c] pt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#e11d48]" aria-hidden="true" />
          <span className="text-sm font-extrabold text-[#0a0a0c]">
            Encrypt with AES-256-GCM
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold text-neutral-600">
          <span>Random salt + IV</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="underline decoration-2 underline-offset-2 hover:text-[#0a0a0c] cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleEncrypt} className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="encrypt-key-input" className="sr-only">
              Secret passphrase
            </label>
            <input
              id="encrypt-key-input"
              type={showKey ? 'text' : 'password'}
              value={passphrase}
              onChange={(e) => {
                setPassphrase(e.target.value);
                setError(null);
              }}
              placeholder="Secret key (min 4 chars)"
              autoComplete="off"
              className="w-full min-h-[46px] border-[2.5px] border-[#0a0a0c] bg-[#f4f1ea] px-3.5 pr-11 font-mono text-sm font-semibold text-[#0a0a0c] placeholder:text-neutral-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#e11d48]"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Hide secret key' : 'Show secret key'}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-[#0a0a0c] hover:text-[#e11d48] cursor-pointer"
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            className="manga-btn inline-flex min-h-[46px] items-center justify-center gap-1.5 bg-[#f4f1ea] px-4 py-2 text-xs font-extrabold text-[#0a0a0c] hover:bg-neutral-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate Key</span>
          </button>

          <button
            type="submit"
            disabled={busy || !sourceText.trim()}
            className="manga-btn inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#e11d48] px-5 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'Locking…' : 'Lock'}</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 border-[2.5px] border-[#0a0a0c] bg-[#fff1f2] px-3.5 py-2.5 text-sm font-bold text-[#9f1239]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {cipherOutput && (
          <div
            data-testid="cipher-output"
            className="border-[2.5px] border-[#0a0a0c] bg-[#0a0a0c] p-4 text-white"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="font-manga text-base tracking-wider text-[#fb7185]">
                LOCKED!
              </span>
              <span className="font-mono text-[11px] text-neutral-300">
                Share cipher & key separately
              </span>
            </div>

            <p className="break-all font-mono text-xs leading-relaxed tracking-tight text-[#f4f1ea]">
              {cipherOutput}
            </p>

            {shareUrl && (
              <div className="mt-3 border-t-2 border-dashed border-neutral-700 pt-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-neutral-200">
                    <Link2 className="h-3.5 w-3.5 text-[#fb7185]" aria-hidden="true" />
                    <span>Share Link</span>
                  </span>
                  <span className="font-mono text-neutral-400">
                    Key not included
                  </span>
                </div>
                <input
                  type="text"
                  readOnly
                  aria-label="Encrypted message share link"
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full min-h-[38px] border-2 border-neutral-700 bg-neutral-900 px-2.5 py-1.5 font-mono text-[11px] text-neutral-100 focus:border-[#fb7185] focus:outline-none"
                />
              </div>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {shareUrl && (
                <button
                  type="button"
                  onClick={() => handleCopy(shareUrl, setCopiedLink)}
                  className="manga-btn inline-flex min-h-[38px] items-center gap-1.5 bg-[#e11d48] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleCopy(cipherOutput, setCopiedCipher)}
                className="manga-btn inline-flex min-h-[38px] items-center gap-1.5 bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0a0a0c] cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedCipher ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Cipher Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Cipher</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopy(passphrase, setCopiedKey)}
                className="manga-btn inline-flex min-h-[38px] items-center gap-1.5 bg-[#f4f1ea] px-3.5 py-1.5 text-xs font-extrabold text-[#0a0a0c] cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Key Copied</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Key</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onLoadIntoBar(cipherOutput)}
                className="manga-btn inline-flex min-h-[38px] items-center gap-1.5 bg-neutral-800 px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Test Decrypt</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
