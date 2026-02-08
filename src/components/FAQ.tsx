import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { faqs } from '@/lib/faqs';

export function FAQ() {
  useEffect(() => {
    document.title = 'FAQ — MRI.pics | Free Private DICOM Viewer';

    // Inject FAQ structured data
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'faq-jsonld';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
    document.head.appendChild(script);

    return () => {
      document.title = 'MRI.pics — View Medical Images Privately';
      document.getElementById('faq-jsonld')?.remove();
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <header className="border-b border-slate-100">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <span className="text-xl font-bold text-slate-900">MRI.pics</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Frequently Asked Questions</h1>
        <p className="text-slate-500 mb-10">Everything you need to know about viewing medical images with MRI.pics.</p>

        <div className="space-y-8">
          {faqs.map((faq, i) => (
            <div key={i} className="border-b border-slate-100 pb-6">
              <h2 className="text-base font-semibold text-slate-900 mb-2">{faq.question}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-sm text-slate-500">
            Still have questions? Contact us at{' '}
            <a href="mailto:hello@mri.pics" className="text-blue-600 hover:underline">hello@mri.pics</a>
          </p>
        </div>
      </main>
    </div>
  );
}
