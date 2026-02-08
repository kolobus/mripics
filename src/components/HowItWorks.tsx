import { Disc3, FolderSearch, FileSearch2, MousePointerClick } from 'lucide-react';

const steps = [
  {
    icon: Disc3,
    title: 'Insert the disc',
    description: 'Put your hospital CD/DVD into your computer. No drive? USB CD readers are about $15.',
  },
  {
    icon: FolderSearch,
    title: 'Open the disc',
    description: 'Windows: open File Explorer (D: or E: drive). Mac: click the disc on Desktop or Finder sidebar.',
  },
  {
    icon: FileSearch2,
    title: 'Find the DICOM folder',
    description: 'Look for folders named DICOM, IMAGES, or numbered folders. Files may have .dcm extension or no extension — both work.',
  },
  {
    icon: MousePointerClick,
    title: 'Drag it here',
    description: 'Drag the entire folder onto this page. Or click "Select Folder" above and choose it. ZIP files work too.',
  },
];

export function HowItWorks() {
  return (
    <section className="py-12">
      <h2 className="text-2xl font-bold text-center mb-2">
        📖 How to get files from your hospital CD
      </h2>
      <p className="text-center text-muted-foreground mb-10">
        Most hospitals provide imaging results on a CD or DVD
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {steps.map((step, i) => (
          <div
            key={i}
            className="relative flex flex-col items-center text-center p-6 rounded-xl bg-card border border-border/50 hover:border-border hover:shadow-sm transition-all"
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
              {i + 1}
            </div>
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 mt-2">
              <step.icon className="h-6 w-6 text-primary" />
            </div>
            <h3 className="font-semibold mb-2">{step.title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {step.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
