import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Scan Your Story",
  description: "Scan your PRIME.HOOD piece to unlock your unique story.",
  robots: { index: false }, // Don't index scanner — customer-facing tool
};

export default function ScanPage() {
  return (
    <main className="min-h-screen bg-black text-white px-4 py-12">
      <div className="max-w-lg mx-auto text-center space-y-6">
        <div className="text-xs text-zinc-500 uppercase tracking-widest">PRIME.HOOD</div>
        <h1 className="text-4xl font-black tracking-tight">Scan Your Story</h1>
        <p className="text-zinc-400">
          Point your camera at the artwork on your PRIME.HOOD piece to unlock the story behind it.
        </p>

        {/* Privacy notice — required before camera access */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 text-left text-sm text-zinc-400">
          <p className="font-semibold text-zinc-200 mb-1">📷 Camera Access & Privacy</p>
          <p>
            Your camera is used only to identify the artwork on your garment. No images are stored
            without your explicit consent. Your story remains private by default.
          </p>
        </div>

        {/* Scanner UI — client component loaded lazily */}
        <ScannerClient />

        <div className="text-xs text-zinc-600 space-y-1">
          <p>Having trouble? <Link href="/account/stories" className="text-zinc-400 underline">Claim your story manually</Link></p>
          <p>Need help? <Link href="/contact" className="text-zinc-400 underline">Contact support</Link></p>
        </div>
      </div>
    </main>
  );
}

// Lazy-loaded scanner to avoid WASM bundle on other pages
function ScannerClient() {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
      <div className="aspect-square flex flex-col items-center justify-center gap-4 p-8">
        <div className="w-20 h-20 rounded-full border-2 border-zinc-600 flex items-center justify-center">
          <svg className="w-10 h-10 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2" />
          </svg>
        </div>
        <p className="text-zinc-400 text-sm">
          Scanner coming in <strong className="text-zinc-200">Sprint 7</strong>
        </p>
        <p className="text-xs text-zinc-600 max-w-xs">
          OpenCV.js browser-side matching + server-side verification. Build requires real DTF-printed
          shirt test dataset for calibration.
        </p>
      </div>
    </div>
  );
}
