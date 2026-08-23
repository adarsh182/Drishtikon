import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadComments } from '../services/api';
import { useConsultation } from '../context/ConsultationContext';
import { Upload as UploadIcon, CheckCircle, Download, ArrowRight, GitCompare, LayoutDashboard, XCircle } from 'lucide-react';
import type { UploadResult } from '../types';

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState<string>('');
  const [replace, setReplace] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [showErrors, setShowErrors] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { consultations, selectedConsultationId, refreshConsultations, setSelectedConsultationId } = useConsultation();
  const [targetConsultationId, setTargetConsultationId] = useState<number | null>(() => selectedConsultationId ?? null);

  useEffect(() => {
    // Only set initial default if targetConsultationId is null
    if (targetConsultationId === null) {
      if (selectedConsultationId) {
        setTargetConsultationId(selectedConsultationId);
      } else if (consultations.length > 0) {
        setTargetConsultationId(consultations[0].id);
      }
    }
  }, [selectedConsultationId, consultations, targetConsultationId]);

  useEffect(() => {
    if (loading) {
      setLoadingStep(1); // File Selected
      const t1 = setTimeout(() => setLoadingStep(2), 800); // Schema detected
      const t2 = setTimeout(() => setLoadingStep(3), 1600); // Validation
      const t3 = setTimeout(() => setLoadingStep(4), 2400); // Analysis
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    } else {
      setLoadingStep(0);
    }
  }, [loading]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const validateAndSetFile = (f: File) => {
    if (!f.name.endsWith('.csv')) {
      setError('Please upload a valid .csv file.');
      return;
    }
    setError(null);
    setFile(f);
    if (!title) {
      const baseName = f.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setTitle(baseName.charAt(0).toUpperCase() + baseName.slice(1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a CSV file to upload.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setShowErrors(false);

    try {
      const res = await uploadComments(
        file,
        replace && targetConsultationId ? targetConsultationId : undefined,
        replace,
        title.trim() || undefined
      );

      if (!res.success) {
        const err: any = new Error(res.message);
        err.friendlyMessage = res.message;
        throw err;
      }

      setResult(res);
      await refreshConsultations();
      if (res.consultation_id) {
        setSelectedConsultationId(res.consultation_id);
      }
    } catch (err: any) {
      setError(
        err.friendlyMessage ||
        err?.response?.data?.detail ||
        'Upload failed. Please ensure the CSV has a comment column.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-6">
        <div className="w-12 h-12 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900">Analyzing Feedback Dataset</h3>
          <p className="text-xs text-slate-500">
            Running local multilingual sentiment and semantic issue classification pipeline.
          </p>
        </div>

        <div className="max-w-xs mx-auto space-y-3 pt-4 border-t border-slate-100">
          {[
            { step: 1, label: 'File selected' },
            { step: 2, label: 'Schema detected' },
            { step: 3, label: 'Validation complete' },
            { step: 4, label: 'Analysis in progress' },
          ].map((s) => (
            <div key={s.step} className="flex items-center gap-3">
              <div className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                loadingStep > s.step
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : loadingStep === s.step
                  ? 'border-slate-800 border-t-transparent animate-spin'
                  : 'border-slate-200'
              }`}>
                {loadingStep > s.step && <CheckCircle size={10} />}
              </div>
              <span className={`text-xs ${loadingStep >= s.step ? 'text-slate-800 font-medium' : 'text-slate-400'}`}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Ingest Consultation CSV</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Upload public feedback to run multilingual sentiment, policy issue classification, and trajectory analysis.
        </p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded p-4 flex items-start justify-between gap-3 text-rose-800 animate-in fade-in duration-200">
          <div className="flex items-start gap-2.5">
            <XCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-xs font-semibold text-rose-900">Upload / Validation Error</strong>
              <p className="text-xs mt-1">{error}</p>
            </div>
          </div>
          <button
            onClick={() => setError(null)}
            className="self-start text-xs font-medium bg-rose-100 hover:bg-rose-200 text-rose-900 px-3 py-1.5 rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload Success Report */}
      {result && (
        <div className="bg-white border border-slate-200 rounded p-6 space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
              <CheckCircle size={18} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Dataset Processed Successfully</h3>
              <p className="text-xs text-slate-500 mt-0.5">{result.message}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded text-center border border-slate-100">
            <div className="space-y-1">
              <span className="block text-slate-500 text-xs">Total Rows Received</span>
              <strong className="text-slate-900">{result.rows_total?.toLocaleString()}</strong>
            </div>

            <div className="space-y-1">
              <span className="block text-emerald-600 text-xs font-medium">Rows Analyzed</span>
              <strong className="text-slate-900">{result.rows_processed?.toLocaleString()}</strong>
            </div>

            <div className="space-y-1">
              <span className="block text-amber-600 text-xs font-medium">Rows Filtered</span>
              <strong className="text-slate-900">{result.rows_filtered?.toLocaleString() || 0}</strong>
            </div>

            <div className="space-y-1">
              <span className="block text-rose-600 text-xs font-medium">Rows Failed</span>
              <strong className="text-slate-900">{result.rows_failed?.toLocaleString() || 0}</strong>
            </div>
          </div>

          {((result.rows_failed ?? 0) > 0 || (result.rows_filtered ?? 0) > 0) && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-amber-900 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-medium">
                  {(result.rows_failed || 0) + (result.rows_filtered || 0)} rows could not be processed completely.
                </p>
                {result.row_errors && result.row_errors.length > 0 && (
                  <button
                    onClick={() => setShowErrors(!showErrors)}
                    className="text-xs font-medium text-rose-700 hover:text-rose-900 underline"
                  >
                    {showErrors ? 'Hide Row Errors' : 'View Error Log'}
                  </button>
                )}
              </div>

              {showErrors && result.row_errors && (
                <div className="mt-3 max-h-40 overflow-y-auto space-y-2 border-t border-rose-100 pt-2 text-[11px]">
                  {result.row_errors.map((err: any, i: number) => (
                    <div key={i} className="flex justify-between border-b border-rose-50 pb-1">
                      <span>Row {err.row}: {err.error}</span>
                      <span className="text-slate-400 truncate max-w-[200px]">{err.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-4 py-2 rounded transition-colors"
            >
              <LayoutDashboard size={14} /> Open Policy Dashboard
            </button>
            <button
              onClick={() => navigate('/evolution')}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium px-4 py-2 rounded transition-colors"
            >
              <GitCompare size={14} /> View Draft Trajectories
            </button>
            <button
              onClick={() => {
                setResult(null);
                setFile(null);
                setTitle('');
              }}
              className="text-xs text-slate-500 hover:text-slate-700 font-medium px-2 py-2 ml-auto"
            >
              Upload Another Dataset
            </button>
          </div>
        </div>
      )}

      {/* Main Upload Form */}
      {!result && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded p-6 sm:p-10 text-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-slate-800 bg-slate-100/80'
                : file
                ? 'border-slate-400 bg-slate-50'
                : 'border-slate-300 hover:border-slate-400 bg-white'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={(e) => e.target.files?.[0] && validateAndSetFile(e.target.files[0])}
              className="hidden"
            />
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-600">
              <UploadIcon size={20} />
            </div>

            {file ? (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-900">{file.name}</p>
                <p className="text-[11px] text-slate-400 font-mono">{(file.size / 1024).toFixed(1)} KB · CSV ready to analyze</p>
                <span className="inline-block mt-2 text-[11px] font-medium text-blue-700 hover:underline">
                  Click to choose a different file
                </span>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-700">
                  Drag and drop consultation CSV here, or <span className="text-blue-700 underline font-semibold">browse</span>
                </p>
                <p className="text-[11px] text-slate-400">
                  Accepts CSV files with comment text, draft versions, stakeholder groups, and legal clauses.
                </p>
              </div>
            )}
          </div>

          {/* Form Options */}
          <div className="bg-white border border-slate-200 rounded p-4 sm:p-6 space-y-4">
            <div className="space-y-1">
              <label htmlFor="title" className="block text-xs font-medium text-slate-700">
                Consultation Dataset Name
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Companies Act Revision 2026"
                className="w-full border border-slate-200 rounded px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400"
              />
            </div>

            {/* Ingestion Mode */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="block text-xs font-medium text-slate-700">Ingestion Mode</span>
              <div className="space-y-2 text-xs text-slate-700">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="mode"
                    checked={!replace}
                    onChange={() => setReplace(false)}
                    className="text-slate-900 focus:ring-slate-400 mt-0.5"
                  />
                  <div>
                    <span className="font-medium">Create new consultation archive</span>
                    <p className="text-slate-500 text-[11px] mt-0.5">Saves comments as an isolated, new consultation repository</p>
                  </div>
                </label>

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="mode"
                    checked={replace}
                    disabled={consultations.length === 0}
                    onChange={() => setReplace(true)}
                    className="text-slate-900 focus:ring-slate-400 mt-0.5"
                  />
                  <div>
                    <span className="font-medium">Replace existing dataset comments</span>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      {consultations.length === 0
                        ? 'No existing datasets available to replace'
                        : 'Overwrites existing dataset comments and analysis'}
                    </p>
                  </div>
                </label>

                {replace && consultations.length > 0 && (
                  <div className="mt-2 pl-5 pt-1 space-y-1">
                    <label htmlFor="target-dataset" className="block text-[11px] font-medium text-slate-600">
                      Select dataset to overwrite:
                    </label>
                    <select
                      id="target-dataset"
                      value={targetConsultationId ?? consultations[0]?.id ?? ''}
                      onChange={(e) => setTargetConsultationId(Number(e.target.value))}
                      className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-slate-400"
                    >
                      {consultations.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.id} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <a
              href="/mca_econsultation_demo.csv"
              download="mca_econsultation_demo.csv"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              <Download size={13} /> Download Template CSV
            </a>

            <button
              type="submit"
              disabled={!file}
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-5 py-2.5 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              Run Multilingual Analysis <ArrowRight size={14} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
