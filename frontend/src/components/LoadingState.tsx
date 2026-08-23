import { Loader2 } from 'lucide-react';

export default function LoadingState({ message = 'Loading data...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 px-4 text-center animate-in fade-in duration-500 delay-150 fill-mode-both">
      <div className="bg-white p-4 rounded-full shadow-sm border border-slate-100 mb-4">
        <Loader2 size={24} className="text-indigo-600 animate-spin" strokeWidth={2.5} />
      </div>
      <h3 className="text-sm font-bold text-slate-800 tracking-tight">Processing Request</h3>
      <p className="text-xs font-medium text-slate-500 mt-1">{message}</p>
    </div>
  );
}
