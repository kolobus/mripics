import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DropZone } from './DropZone';
import { HowItWorks } from './HowItWorks';
import { Shield, Globe, Zap } from 'lucide-react';

const MARKETING_KEY = 'mri-pics-show-marketing';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { faqs } from '@/lib/faqs';

export function Landing() {
  const [showMarketing, setShowMarketing] = useState(() => {
    const stored = localStorage.getItem(MARKETING_KEY);
    return stored === null ? true : stored === 'true';
  });

  useEffect(() => {
    localStorage.setItem(MARKETING_KEY, String(showMarketing));
  }, [showMarketing]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      {/* Header */}
      <header className="border-b border-slate-100">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-slate-900">MRI.pics</span>
          </div>
          <span className="text-xs text-slate-400 hidden sm:block">
            Free · Private · Open Source
          </span>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-5xl mx-auto px-6">
        <section className="pt-16 pb-8 text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4 tracking-tight">
            View Your CT, MRI & X-ray
          </h1>
          <p className="text-xl text-slate-500 mb-12 max-w-2xl mx-auto">
            Privately in your browser. No upload. Free.
          </p>
        </section>

        {/* Drop Zone */}
        <section className="max-w-2xl mx-auto mb-16">
          <DropZone />
        </section>

        {/* Toggle marketing content */}
        <div className="text-center mb-8">
          <button
            onClick={() => setShowMarketing(!showMarketing)}
            className="text-xs text-slate-300 hover:text-slate-400 transition"
          >
            {showMarketing ? 'hide marketing fluff ↑' : 'show marketing fluff ↓'}
          </button>
        </div>

        {showMarketing && <>
        {/* Privacy Banner */}
        <section className="max-w-3xl mx-auto mb-16">
          <div className="bg-slate-900 text-white rounded-2xl p-8 md:p-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-emerald-500/20 flex items-center justify-center mb-3">
                  <Shield className="h-5 w-5 text-emerald-400" />
                </div>
                <h3 className="font-semibold mb-1">100% Private</h3>
                <p className="text-sm text-slate-400">
                  Files never leave your device. Everything runs in your browser.
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-blue-500/20 flex items-center justify-center mb-3">
                  <Zap className="h-5 w-5 text-blue-400" />
                </div>
                <h3 className="font-semibold mb-1">Instant</h3>
                <p className="text-sm text-slate-400">
                  No sign-up, no download, no waiting. Drop files and view.
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-purple-500/20 flex items-center justify-center mb-3">
                  <Globe className="h-5 w-5 text-purple-400" />
                </div>
                <h3 className="font-semibold mb-1">Works Everywhere</h3>
                <p className="text-sm text-slate-400">
                  Any modern browser. No plugins or software needed.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <HowItWorks />

        {/* What You Can View */}
        <section className="max-w-3xl mx-auto py-12">
          <h2 className="text-2xl font-bold text-center mb-8">
            What You Can View
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
            <div className="p-5 rounded-xl bg-white border border-slate-100">
              <p className="text-3xl mb-2">🧠</p>
              <h3 className="font-semibold text-slate-900 mb-1">MRI Scans</h3>
              <p className="text-sm text-slate-500">Brain, spine, joints, abdomen — any MRI study from your hospital CD or patient portal.</p>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-100">
              <p className="text-3xl mb-2">🦴</p>
              <h3 className="font-semibold text-slate-900 mb-1">CT Scans</h3>
              <p className="text-sm text-slate-500">Chest CT, abdominal CT, head CT — scroll through all slices with window/level controls.</p>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-100">
              <p className="text-3xl mb-2">📷</p>
              <h3 className="font-semibold text-slate-900 mb-1">X-rays &amp; More</h3>
              <p className="text-sm text-slate-500">Digital X-rays, mammograms, ultrasound images — any standard DICOM file format.</p>
            </div>
          </div>
        </section>

        {/* SEO text block -->}
        <section className="max-w-2xl mx-auto pb-12">
          <h2 className="text-lg font-semibold text-slate-700 mb-3">Why MRI.pics?</h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-3">
            Most hospitals give you medical images on a CD that only works with outdated Windows software.
            MRI.pics lets you open DICOM files directly in your browser — no installs, no Java plugins, no headaches.
            Works with any CT scan, MRI, X-ray, or ultrasound in standard DICOM format.
          </p>
          <p className="text-sm text-slate-500 leading-relaxed mb-3">
            Unlike other online DICOM viewers, your files are never uploaded anywhere.
            All image processing happens locally using WebAssembly and WebGL.
            Your medical data stays on your computer — we can't see it even if we wanted to.
          </p>
          <p className="text-sm text-slate-500 leading-relaxed mb-3">
            Need to convert DICOM to PNG, JPEG, or PDF? Open your scan and export any slice as a standard image —
            perfect for sharing with your doctor or adding to medical records.
          </p>
          <p className="text-sm text-slate-500 leading-relaxed">
            Looking for an alternative to desktop DICOM viewers like RadiAnt, OsiriX, Horos, or MicroDicom?
            MRI.pics works directly in your browser on any platform — Windows, Mac, Linux, even Chromebooks.
            No downloads, no Java, no plugins. Just open and view.
          </p>
        </section>

        {/* FAQ */}
        <section className="max-w-2xl mx-auto py-16">
          <h2 className="text-2xl font-bold text-center mb-8">
            Frequently Asked Questions
          </h2>
          <Accordion type="single" collapsible className="w-full">
            {faqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-left text-sm font-medium">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        </>}

        {/* Footer */}
        <footer className="border-t border-slate-100 py-8 text-center space-y-2">
          <p className="text-sm text-slate-400">
            🔒 Your medical images never leave your device.
          </p>
          <p className="text-xs text-slate-300">
            MRI.pics is not a diagnostic tool. Always consult your healthcare provider.
          </p>
          <div className="flex items-center justify-center gap-3 text-xs text-slate-400 pt-2">
            <Link to="/faq" className="hover:text-slate-600 transition">FAQ</Link>
            <span>·</span>
            <Link to="/privacy" className="hover:text-slate-600 transition">Privacy Policy</Link>
            <span>·</span>
            <a href="https://github.com/kolobus/mripics" target="_blank" rel="noopener noreferrer" className="hover:text-slate-600 transition">GitHub</a>
            <span>·</span>
            <a href="mailto:hello@mri.pics" className="hover:text-slate-600 transition">Contact</a>
            <span>·</span>
            <a href="mailto:abuse@mri.pics" className="hover:text-slate-600 transition">Report Abuse</a>
          </div>
        </footer>
      </main>
    </div>
  );
}
