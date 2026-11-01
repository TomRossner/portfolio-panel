import { Loader2 } from 'lucide-react';

export default function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`mx-auto size-7 animate-spin text-zinc-500 ${className}`} aria-label="Loading" />;
}
