import { useRef, useState, type ReactNode } from 'react';
import { Upload } from 'lucide-react';

/** Click-or-drop file picker. Renders `children` instead of the default prompt when provided. */
export default function FileDrop({
  accept,
  onFile,
  hint,
  label = 'Click to choose a file or drag it here',
  disabled,
  children,
}: {
  accept: string;
  onFile: (file: File) => void;
  hint?: string;
  label?: string;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-disabled={disabled}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f && !disabled) onFile(f);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors ${
        over ? 'border-accent bg-accent/10' : 'border-zinc-700 hover:border-zinc-500'
      } ${disabled ? 'pointer-events-none opacity-50' : ''}`}
    >
      {children ?? (
        <>
          <Upload className="mb-2 size-6 text-zinc-500" />
          <p className="text-sm font-semibold text-zinc-300">{label}</p>
          {hint && <p className="text-xs text-zinc-500">{hint}</p>}
        </>
      )}
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}
