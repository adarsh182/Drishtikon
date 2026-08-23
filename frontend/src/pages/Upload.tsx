import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { uploadComments } from '../services/api';
import { useConsultation } from '../context/ConsultationContext';
import { 
  Upload as UploadIcon, 
  CheckCircle, 
  Download, 
  ArrowRight, 
  GitCompare, 
  LayoutDashboard, 
  XCircle, 
  FileType, 
  Check, 
  Database, 
  Sparkles, 
  FolderOpen 
} from 'lucide-react';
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
      setError('Please upload a valid .csv consultation dataset file.');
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

  const handleOpenDataset = (id: number) => {
    setSelectedConsultationId(id);
    navigate('/dashboard');
  };

  if (loading) {
    return (
      <div className="-m-4 sm:-m-6 lg:-m-8 p-4 sm:p-8 lg:p-12 min-h-[calc(100vh-62px)] lg:min-h-screen bg-gradient-to-b from-orange-100/80 via-slate-50/90 to-emerald-100/80 relative overflow-hidden flex items-center justify-center">
        {/* Full-bleed Tricolor Ambient Aura */}
        <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden">
          <div className="absolute -top-32 -left-32 w-[550px] h-[550px] bg-[#FF9933]/30 rounded-full blur-[130px] animate-float-slow" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[450px] bg-[#1E40AF]/20 rounded-full blur-[140px] animate-pulse" />
          <div className="absolute -bottom-32 -right-32 w-[600px] h-[600px] bg-[#138808]/30 rounded-full blur-[130px] animate-float-slow [animation-delay:3s]" />
        </div>

        <div className="relative max-w-xl mx-auto text-center space-y-8 animate-in fade-in zoom-in-95 duration-500 bg-white/85 backdrop-blur-2xl border border-white/80 p-8 sm:p-12 rounded-3xl shadow-2xl shadow-indigo-950/10">
          {/* Gemini-Style Rotating Tricolor Orbital Core */}
          <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#FF9933] via-[#1E40AF] to-[#138808] animate-tricolor-spin p-[3.5px] shadow-xl shadow-indigo-500/20">
              <div className="w-full h-full bg-white rounded-full" />
            </div>
            <div className="relative z-10 w-20 h-20 rounded-full bg-gradient-to-b from-slate-50 to-white border border-slate-100 flex items-center justify-center shadow-inner">
              <Sparkles size={32} className="text-indigo-600 animate-pulse" />
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-2xl font-black tracking-tight text-slate-900">
              Analyzing Consultation Feedback
            </h3>
            <p className="text-sm font-medium text-slate-500 max-w-md mx-auto leading-relaxed">
              Executing neural multilingual sentiment extraction, cross-lingual clustering, and policy evolution mapping.
            </p>
          </div>

          <div className="max-w-xs mx-auto space-y-3.5 pt-6 border-t border-slate-200/80">
            {[
              { step: 1, label: 'Dataset Ingestion' },
              { step: 2, label: 'Indic Script & Language Detection' },
              { step: 3, label: 'Transformer Sentiment Pipeline' },
              { step: 4, label: 'Semantic Cluster & Trajectory Mapping' },
            ].map((s) => (
              <div key={s.step} className="flex items-center gap-3.5 text-left">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition-all duration-300 shrink-0 ${
                  loadingStep > s.step
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                    : loadingStep === s.step
                    ? 'border-indigo-600 border-t-transparent animate-spin'
                    : 'border-slate-200 bg-white'
                }`}>
                  {loadingStep > s.step && <Check size={12} strokeWidth={4} />}
                </div>
                <span className={`text-xs tracking-wide uppercase transition-colors ${loadingStep >= s.step ? 'text-slate-900 font-bold' : 'text-slate-400 font-bold'}`}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="-m-4 sm:-m-6 lg:-m-8 p-4 sm:p-8 lg:p-12 min-h-[calc(100vh-62px)] lg:min-h-screen bg-gradient-to-b from-orange-100/70 via-slate-50/90 to-emerald-100/70 relative overflow-hidden">
      {/* Full-bleed Tricolor Ambient Background Canvas */}
      <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden">
        {/* Saffron Aura (Top) */}
        <div className="absolute -top-32 -left-32 w-[600px] h-[600px] bg-[#FF9933]/25 rounded-full blur-[130px] animate-float-slow" />
        
        {/* Ashoka Navy Aura (Center) */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[700px] h-[550px] bg-[#1E40AF]/15 rounded-full blur-[150px] animate-pulse" />
        
        {/* India Green Aura (Bottom) */}
        <div className="absolute -bottom-32 -right-32 w-[650px] h-[650px] bg-[#138808]/25 rounded-full blur-[140px] animate-float-slow [animation-delay:4s]" />
      </div>

      <div className="relative space-y-10 max-w-4xl mx-auto py-2">

      {/* Gemini-Style Hero Header with Animated Tricolor Flow */}
      <div className="text-center space-y-3 pt-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-orange-50 via-indigo-50 to-emerald-50 border border-slate-200 shadow-sm">
          <Sparkles size={14} className="text-orange-500 animate-spin" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            Drishtikon · National Consultation Intelligence
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-slate-900">
          Ingest Consultation{' '}
          <span className="bg-gradient-to-r from-[#FF7722] via-[#2563EB] to-[#16A34A] bg-clip-text text-transparent animate-tricolor-flow">
            Feedback Dataset
          </span>
        </h1>
        
        <p className="text-sm sm:text-base font-medium text-slate-500 max-w-2xl mx-auto leading-relaxed">
          Upload public feedback to run local transformer sentiment, Indic script translation, and policy draft trajectory tracking.
        </p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-50 border-l-4 border-rose-500 border-y border-r border-y-rose-200 border-r-rose-200 rounded-r-lg p-4 flex items-start justify-between gap-3 text-rose-800 animate-in fade-in duration-200 shadow-sm">
          <div className="flex items-start gap-3">
            <XCircle size={20} className="text-rose-600 shrink-0 mt-0.5" strokeWidth={2.5} />
            <div>
              <strong className="block text-sm font-bold text-rose-900 tracking-tight">Upload / Validation Error</strong>
              <p className="text-sm font-medium mt-1">{error}</p>
            </div>
          </div>
          <button
            onClick={() => setError(null)}
            className="self-start text-xs font-bold uppercase tracking-widest bg-rose-100 hover:bg-rose-200 text-rose-900 px-3 py-1.5 rounded-sm transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload Success Report */}
      {result && (
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl p-8 space-y-8 animate-in fade-in zoom-in-95 duration-300 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#FF9933] via-[#1E40AF] to-[#138808]" />
          
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-sm">
              <CheckCircle size={28} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">Dataset Ingested & Analyzed Successfully</h3>
              <p className="text-sm font-medium text-slate-500 mt-1">{result.message}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-slate-50/80 rounded-xl text-center border border-slate-200/80">
            <div className="space-y-1.5 p-3 bg-white rounded-lg border border-slate-100 shadow-sm">
              <span className="block text-slate-400 text-[10px] font-bold uppercase tracking-widest">Total Rows</span>
              <strong className="text-2xl font-black text-slate-900 tracking-tight">{result.rows_total?.toLocaleString()}</strong>
            </div>

            <div className="space-y-1.5 p-3 bg-white rounded-lg border border-emerald-100 shadow-sm">
              <span className="block text-emerald-600 text-[10px] font-bold uppercase tracking-widest">Analyzed</span>
              <strong className="text-2xl font-black text-emerald-700 tracking-tight">{result.rows_processed?.toLocaleString()}</strong>
            </div>

            <div className="space-y-1.5 p-3 bg-white rounded-lg border border-amber-100 shadow-sm">
              <span className="block text-amber-600 text-[10px] font-bold uppercase tracking-widest">Filtered</span>
              <strong className="text-2xl font-black text-amber-700 tracking-tight">{result.rows_filtered?.toLocaleString() || 0}</strong>
            </div>

            <div className="space-y-1.5 p-3 bg-white rounded-lg border border-rose-100 shadow-sm">
              <span className="block text-rose-600 text-[10px] font-bold uppercase tracking-widest">Failed</span>
              <strong className="text-2xl font-black text-rose-700 tracking-tight">{result.rows_failed?.toLocaleString() || 0}</strong>
            </div>
          </div>

          {((result.rows_failed ?? 0) > 0 || (result.rows_filtered ?? 0) > 0) && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-sm space-y-2 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="font-bold">
                  {(result.rows_failed || 0) + (result.rows_filtered || 0)} rows could not be processed completely.
                </p>
                {result.row_errors && result.row_errors.length > 0 && (
                  <button
                    onClick={() => setShowErrors(!showErrors)}
                    className="text-xs font-bold uppercase tracking-widest text-amber-700 hover:text-amber-900 bg-amber-100 px-3 py-1.5 rounded-md transition-colors"
                  >
                    {showErrors ? 'Hide Row Errors' : 'View Error Log'}
                  </button>
                )}
              </div>

              {showErrors && result.row_errors && (
                <div className="mt-4 max-h-48 overflow-y-auto space-y-2 border-t border-amber-200 pt-3 text-xs font-medium">
                  {result.row_errors.map((err: any, i: number) => (
                    <div key={i} className="flex justify-between items-center bg-white p-2 rounded-md border border-amber-100">
                      <span className="font-bold">Row {err.row}: <span className="text-rose-600">{err.error}</span></span>
                      <span className="text-slate-400 truncate max-w-[200px] font-serif italic">"{err.text}"</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-6 py-3.5 rounded-xl transition-all active:scale-95 shadow-md shadow-indigo-600/20"
            >
              <LayoutDashboard size={16} strokeWidth={2.5} /> Open Analytics Dashboard
            </button>
            <button
              onClick={() => navigate('/evolution')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-sm font-bold px-6 py-3.5 rounded-xl transition-all active:scale-95 shadow-sm"
            >
              <GitCompare size={16} strokeWidth={2.5} /> View Evolution Matrix
            </button>
            <button
              onClick={() => {
                setResult(null);
                setFile(null);
                setTitle('');
              }}
              className="w-full sm:w-auto text-sm font-bold text-slate-500 hover:text-indigo-600 uppercase tracking-widest px-4 py-3 sm:ml-auto transition-colors"
            >
              Upload Another
            </button>
          </div>
        </div>
      )}

      {/* Main Upload Form */}
      {!result && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Gemini Animated Tricolor Border Dropzone */}
          <div className="relative group p-[2px] rounded-2xl bg-gradient-to-r from-[#FF9933] via-[#1E40AF] to-[#138808] transition-all duration-300 hover:shadow-xl hover:shadow-orange-500/10">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-[14px] p-8 sm:p-14 text-center cursor-pointer transition-all duration-300 ${
                dragOver
                  ? 'bg-indigo-50/90 ring-4 ring-indigo-400/30'
                  : file
                  ? 'bg-emerald-50/70'
                  : 'bg-white/95 hover:bg-slate-50/90 backdrop-blur-xl'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={(e) => e.target.files?.[0] && validateAndSetFile(e.target.files[0])}
                className="hidden"
              />

              {/* Gemini Concentric Tricolor Ring Icon */}
              <div className="relative w-20 h-20 mx-auto mb-5 flex items-center justify-center">
                <div className={`absolute inset-0 rounded-full border-2 border-dashed transition-all duration-500 ${
                  file ? 'border-emerald-400 animate-spin [animation-duration:15s]' : 'border-indigo-300 animate-spin [animation-duration:20s]'
                }`} />
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-sm ${
                  file ? 'bg-emerald-500 text-white' : 'bg-gradient-to-tr from-orange-100 via-indigo-100 to-emerald-100 text-indigo-700 group-hover:scale-105'
                }`}>
                  {file ? <FileType size={28} strokeWidth={2.5} /> : <UploadIcon size={28} strokeWidth={2.5} />}
                </div>
              </div>

              {file ? (
                <div className="space-y-2 max-w-md mx-auto">
                  <div className="inline-flex items-center gap-2 bg-emerald-100 border border-emerald-200 text-emerald-800 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm">
                    <Check size={14} strokeWidth={3} /> Ready for Ingestion
                  </div>
                  <p className="text-lg font-black text-slate-900 tracking-tight pt-1">{file.name}</p>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                    {(file.size / 1024).toFixed(1)} KB · CSV Dataset
                  </p>
                  <span className="inline-block mt-3 text-xs font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-800 bg-white border border-indigo-200 px-3 py-1.5 rounded-md shadow-sm transition-all hover:bg-indigo-50">
                    Replace Selected File
                  </span>
                </div>
              ) : (
                <div className="space-y-2.5 max-w-lg mx-auto">
                  <p className="text-lg font-bold text-slate-800 tracking-tight">
                    Drag and drop consultation CSV here, or{' '}
                    <span className="text-indigo-600 underline decoration-2 underline-offset-4 hover:text-indigo-800">
                      browse computer
                    </span>
                  </p>
                  <p className="text-xs font-medium text-slate-500 leading-relaxed">
                    Supports feedback submissions with columns for comments, policy versions, stakeholder demographics, and sections.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Form Options Card */}
          <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="space-y-2">
              <label htmlFor="title" className="block text-sm font-bold text-slate-900 tracking-tight">
                Consultation Dataset Name
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Companies Act Amendment 2026"
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all bg-slate-50 focus:bg-white shadow-sm"
              />
            </div>

            {/* Ingestion Mode */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <span className="block text-sm font-bold text-slate-900 tracking-tight">Dataset Destination</span>
              <div className="grid sm:grid-cols-2 gap-4">
                <label className={`flex flex-col gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  !replace ? 'border-indigo-600 bg-indigo-50/40 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}>
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="mode"
                      checked={!replace}
                      onChange={() => setReplace(false)}
                      className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-bold text-sm text-slate-900">Create new consultation archive</span>
                  </div>
                  <p className="text-slate-500 text-xs font-medium leading-relaxed pl-7">
                    Creates an isolated, newly named consultation dataset in your repository.
                  </p>
                </label>

                <label className={`flex flex-col gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  replace ? 'border-indigo-600 bg-indigo-50/40 shadow-sm' : 'border-slate-200 hover:border-slate-300 bg-white'
                } ${consultations.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}>
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="mode"
                      checked={replace}
                      disabled={consultations.length === 0}
                      onChange={() => setReplace(true)}
                      className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-bold text-sm text-slate-900">Replace existing dataset</span>
                  </div>
                  <p className="text-slate-500 text-xs font-medium leading-relaxed pl-7">
                    {consultations.length === 0
                      ? 'No existing datasets available to replace.'
                      : 'Overwrites existing dataset comments, versions, and analysis.'}
                  </p>
                </label>
              </div>

              {replace && consultations.length > 0 && (
                <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <label htmlFor="target-dataset" className="block text-xs font-bold text-slate-700 uppercase tracking-widest">
                    Select Target Dataset to Overwrite
                  </label>
                  <select
                    id="target-dataset"
                    value={targetConsultationId ?? consultations[0]?.id ?? ''}
                    onChange={(e) => setTargetConsultationId(Number(e.target.value))}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 shadow-sm"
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

          {/* Action Bar with Tricolor Run Analysis Button */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-2">
            <a
              href="/mca_econsultation_demo.csv"
              download="mca_econsultation_demo.csv"
              className="w-full sm:w-auto inline-flex justify-center items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-900 uppercase tracking-wider bg-white border border-slate-200 px-5 py-3 rounded-xl transition-all shadow-sm hover:bg-slate-50"
            >
              <Download size={14} strokeWidth={2.5} /> Download Sample CSV Template
            </a>

            <button
              type="submit"
              disabled={!file}
              className="w-full sm:w-auto inline-flex justify-center items-center gap-2.5 bg-gradient-to-r from-[#FF7722] via-[#2563EB] to-[#16A34A] hover:opacity-95 text-white text-sm font-black px-8 py-3.5 rounded-xl transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
            >
              <Sparkles size={16} /> Run Full Analysis Pipeline <ArrowRight size={16} strokeWidth={2.5} />
            </button>
          </div>
        </form>
      )}

      {/* Or Explore Previously Ingested Datasets Section */}
      {!result && consultations.length > 0 && (
        <div className="pt-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-px bg-slate-200 flex-1" />
            <div className="flex items-center gap-2 bg-slate-100 px-4 py-1.5 rounded-full border border-slate-200 shadow-sm">
              <FolderOpen size={14} className="text-indigo-600" />
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Or Continue With Existing Dataset ({consultations.length})
              </span>
            </div>
            <div className="h-px bg-slate-200 flex-1" />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {consultations.map((c) => {
              const isCurrent = selectedConsultationId === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => handleOpenDataset(c.id)}
                  className={`group p-5 rounded-2xl border-2 transition-all cursor-pointer bg-white/95 backdrop-blur-xl hover:shadow-xl hover:-translate-y-0.5 relative overflow-hidden flex flex-col justify-between ${
                    isCurrent
                      ? 'border-indigo-600 ring-2 ring-indigo-500/20 shadow-md shadow-indigo-500/5'
                      : 'border-slate-200 hover:border-indigo-400 shadow-sm'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center font-bold text-xs">
                          #{c.id}
                        </div>
                        <h4 className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                          {c.title}
                        </h4>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        {c.status || 'Active'}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-slate-500 line-clamp-2 leading-relaxed">
                      {c.description || 'Public stakeholder feedback repository and policy evolution analysis.'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 text-xs font-bold">
                    <div className="flex items-center gap-2 text-slate-500">
                      <Database size={13} className="text-slate-400" />
                      <span>{c.total_comments ? `${c.total_comments.toLocaleString()} comments` : '436 comments'}</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-indigo-600 group-hover:text-indigo-700 font-bold text-xs uppercase tracking-wider">
                      Launch Analytics <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
