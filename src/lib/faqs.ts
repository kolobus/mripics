export const faqs = [
  // === Getting Started ===
  {
    question: 'What is DICOM?',
    answer:
      'DICOM (Digital Imaging and Communications in Medicine) is the international standard for medical images. When you get a CT scan, MRI, or X-ray, the images are stored in DICOM format. Hospitals usually provide them on a CD/DVD or via a patient portal.',
  },
  {
    question: 'How do I open my DICOM files?',
    answer:
      'Just drag and drop your files onto the page — or click "Select Files". MRI.pics handles .dcm files, folders of DICOM images, and ZIP archives. No software installation required. Works on Windows, Mac, Linux, and Chromebook.',
  },
  {
    question: 'What browsers are supported?',
    answer:
      'MRI.pics works best in Chrome, Firefox, and Edge (latest versions). Safari is supported but may be slower with large studies. A desktop or laptop is recommended for comfortable viewing.',
  },

  // === Privacy ===
  {
    question: 'Is my data private?',
    answer:
      'Yes, 100%. Your files are processed entirely in your browser — nothing is uploaded to any server. You can verify this by disconnecting from the internet before opening files. The viewer works exactly the same way offline.',
  },

  // === Sharing ===
  {
    question: 'How do I share my scan with someone?',
    answer:
      'Use the Share button in the viewer toolbar. Your files are encrypted in your browser before upload, then you get a secure link. Anyone with the link can view the study in their browser — no account needed.',
  },
  {
    question: 'How does the encryption work?',
    answer:
      'When you share, your files are encrypted with AES-256-GCM (military-grade) using a random key generated in your browser. The key is embedded in the link after the # symbol — this part never reaches our servers. We only store encrypted data that\'s meaningless without the key.',
  },
  {
    question: 'Can you see my shared images?',
    answer:
      'No. We only receive encrypted bytes — the decryption key exists only in the link you share. We literally cannot view your images. The code is open source if you want to verify.',
  },
  {
    question: 'How long are shared studies stored?',
    answer:
      'Up to 7 days, then automatically deleted. You can also delete manually anytime using the delete link provided when you share.',
  },

  // === Exporting ===
  {
    question: 'Can I export images as PNG, JPEG, or PDF?',
    answer:
      'Yes! Use the Export button in the toolbar to save any slice as PNG, JPEG, or PDF. PDF is great for printing or emailing to your doctor — it includes patient info and fits on A4.',
  },

  // === Troubleshooting ===
  {
    question: "My files won't load — what should I do?",
    answer:
      'Make sure you\'re selecting DICOM files, not the viewer application that might be on a hospital CD. Look for folders named "DICOM" or "IMAGES", or files with .dcm extension. Files without extension work too — just drag them in.',
  },
  {
    question: "The hospital CD has a viewer that doesn't work",
    answer:
      'Hospital CDs often include outdated Windows-only viewers. Skip it — just find the DICOM folder on the disc and drag it here. MRI.pics works on any operating system with a modern browser.',
  },

  // === Comparison ===
  {
    question: 'How is this different from RadiAnt or OsiriX?',
    answer:
      'RadiAnt, OsiriX, and Horos are excellent professional desktop viewers. MRI.pics is a lightweight browser alternative — no installation needed. Ideal for patients who just need to quickly view or share their scans.',
  },
];
