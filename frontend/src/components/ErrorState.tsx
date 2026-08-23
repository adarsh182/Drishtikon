import { AlertOctagon, RefreshCw } from 'lucide-react';

function formatErrorMessage(message: unknown): string {
  if (typeof message === 'string') return message;
  if (message instanceof Error) return message.message;
  if (message && typeof message === 'object') {
    const detail = (message as { detail?: unknown }).detail;
    if (typeof detail === 'string') return detail;
    return 'The server returned an invalid response. Please retry the request.';
  }
  return 'Unable to load data. Please retry the request.';
}

export default function ErrorState({ message, onRetry }: { message: unknown; onRetry?: () => void }) {
  return (
    <div className="bg-white border border-rose-200 shadow-sm rounded-lg p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 max-w-3xl mx-auto my-8 animate-in slide-in-from-bottom-2 fade-in duration-300">
      <div className="flex items-start sm:items-center gap-3">
        <div className="p-2 bg-rose-50 text-rose-600 rounded-md shrink-0">
          <AlertOctagon size={20} strokeWidth={2.5} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">Failed to load data</h3>
          <p className="text-xs font-medium text-slate-500 mt-0.5 leading-relaxed">{formatErrorMessage(message)}</p>
        </div>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="shrink-0 inline-flex items-center gap-2 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold px-4 py-2 rounded-md transition-all text-xs shadow-sm hover:shadow active:scale-95"
        >
          <RefreshCw size={14} />
          Retry Request
        </button>
      )}
    </div>
  );
}
