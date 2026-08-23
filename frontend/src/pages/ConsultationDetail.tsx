import { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getConsultation, getDashboard } from '../services/api';
import type { Consultation, DashboardData } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { priorityColor } from '../utils/format';
import { ArrowLeft, GitCompare, LayoutDashboard, ArrowRight, Database, Users, AlertTriangle, MessageSquare } from 'lucide-react';

export default function ConsultationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setSelectedConsultationId } = useConsultation();
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [loadingText, setLoadingText] = useState<string>('Connecting to PolicyLens analysis server...');

  const fetchConsultationDetail = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to PolicyLens analysis server...');

    const slowLoadTimer = setTimeout(() => {
      setLoadingText('The analysis server is starting. This may take a few moments.');
    }, 2500);

    Promise.all([getConsultation(Number(id)), getDashboard(Number(id))])
      .then(([c, d]) => {
        clearTimeout(slowLoadTimer);
        setConsultation(c);
        setDashboard(d);
        setLoading(false);
      })
      .catch((err) => {
        clearTimeout(slowLoadTimer);
        setError(err.friendlyMessage || err?.response?.data?.detail || 'Unable to load consultation details.');
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchConsultationDetail();
  }, [id, fetchConsultationDetail]);

  const handleSetActiveAndGoToDashboard = () => {
    if (id) {
      setSelectedConsultationId(Number(id));
      navigate('/');
    }
  };

  const handleSetActiveAndGoToEvolution = () => {
    if (id) {
      setSelectedConsultationId(Number(id));
      navigate('/evolution');
    }
  };

  if (loading) return <LoadingState message={loadingText} />;
  if (error) return <ErrorState message={error} onRetry={fetchConsultationDetail} />;
  if (!consultation || !dashboard) return null;

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div>
        <Link
          to="/consultations"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors uppercase tracking-widest"
        >
          <ArrowLeft size={14} strokeWidth={2.5} /> Back to Datasets
        </Link>
      </div>

      {/* Header */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
        <div className="pl-2">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">{consultation.title}</h2>
            <span className="text-[10px] px-2 py-0.5 rounded-sm font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-widest">
              {consultation.status}
            </span>
          </div>
          <p className="text-sm font-medium text-slate-500 mt-1">
            {consultation.description || 'Public consultation feedback dataset'}
          </p>
        </div>

        <div className="flex items-center gap-3 pl-2 sm:pl-0">
          <button
            onClick={handleSetActiveAndGoToDashboard}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-4 py-2 rounded-md transition-colors shadow-sm active:scale-95"
          >
            <LayoutDashboard size={16} strokeWidth={2.5} /> Open Dashboard
          </button>
          <button
            onClick={handleSetActiveAndGoToEvolution}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold px-4 py-2 rounded-md border border-slate-200 transition-colors shadow-sm active:scale-95"
          >
            <GitCompare size={16} strokeWidth={2.5} /> Policy Evolution
          </button>
        </div>
      </div>

      {/* Compact KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm hover:border-indigo-300 transition-colors group">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
            <MessageSquare size={12} className="text-indigo-400" /> Total Comments
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 tracking-tight">{dashboard.kpis.total.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm hover:border-emerald-300 transition-colors group">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Positive Support
          </p>
          <p className="text-2xl font-black text-emerald-600 mt-1 tracking-tight">{dashboard.kpis.positive_pct}%</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm hover:border-rose-300 transition-colors group">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Negative Concern
          </p>
          <p className="text-2xl font-black text-rose-600 mt-1 tracking-tight">{dashboard.kpis.negative_pct}%</p>
        </div>
        <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-sm hover:border-slate-300 transition-colors group">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
            <Database size={12} className="text-slate-400" /> Draft Versions
          </p>
          <p className="text-2xl font-black text-slate-900 mt-1 tracking-tight">{consultation.versions?.length || 0}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {/* Top Concerns */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangle size={18} strokeWidth={2.5} />
                <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Key Identified Issues</h3>
              </div>
              <Link to={`/comments?consultation_id=${id}`} className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                All Comments <ArrowRight size={14} />
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {dashboard.top_issues.length === 0 ? (
                <div className="p-8 text-center text-slate-500 font-medium text-sm">No specific issues detected in this dataset.</div>
              ) : (
                dashboard.top_issues.map((issue) => (
                  <Link
                    key={issue.issue}
                    to={`/issues/${id}/${encodeURIComponent(issue.issue)}`}
                    className="flex items-center justify-between py-3 px-5 hover:bg-slate-50 transition-colors group relative before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-indigo-500 before:opacity-0 hover:before:opacity-100 before:transition-opacity"
                  >
                    <div>
                      <span className="font-bold text-sm text-slate-900 group-hover:text-indigo-700 block mb-0.5">
                        {issue.issue}
                      </span>
                      <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">{issue.count} comments</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col items-end">
                        <span className={`text-[10px] px-2 py-0.5 rounded-sm font-bold uppercase tracking-widest ${priorityColor(issue.priority_level)}`}>
                          {issue.priority_level}
                        </span>
                        <span className="text-[11px] font-bold text-rose-500 mt-1 font-mono">
                          {issue.negative_pct}% NEG
                        </span>
                      </div>
                      <ArrowRight size={16} className="text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all hidden sm:block" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Draft Versions Sidebar */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Database size={16} className="text-slate-400" /> Draft Policy Versions
            </h3>
            <div className="flex flex-col gap-3">
              {consultation.versions?.length === 0 ? (
                <div className="text-xs text-slate-500 font-medium text-center py-4">No drafts found.</div>
              ) : (
                consultation.versions?.map((v) => (
                  <div key={v.id} className="border border-slate-200 bg-slate-50 rounded-md p-3 hover:border-slate-300 transition-colors">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-bold text-slate-900 text-sm">{v.version_number}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Draft</span>
                    </div>
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
                      <Users size={12} /> {v.comment_count.toLocaleString()} comments
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
