import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getConsultations, getDashboard, deleteConsultation } from '../services/api';
import type { Consultation, DashboardData } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { Check, ArrowRight, Plus, Trash2, Database, LayoutDashboard } from 'lucide-react';

interface ConsultationRowData {
  consultation: Consultation;
  dash?: DashboardData;
}

export default function Consultations() {
  const { selectedConsultationId, setSelectedConsultationId, refreshConsultations, loading: contextLoading } = useConsultation();
  const [rows, setRows] = useState<ConsultationRowData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [loadingText, setLoadingText] = useState<string>('Connecting to Drishtikon analysis server...');

  // Delete confirmation modal state
  const [deleteModal, setDeleteModal] = useState<{ id: number; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchConsultationsData = () => {
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to Drishtikon analysis server...');

    const slowLoadTimer = setTimeout(() => {
      setLoadingText('The analysis server is starting. This may take a few moments.');
    }, 2500);

    getConsultations()
      .then(async (list) => {
        const rowList: ConsultationRowData[] = [];
        for (const c of list) {
          try {
            const dash = await getDashboard(c.id);
            rowList.push({ consultation: c, dash });
          } catch {
            rowList.push({ consultation: c });
          }
        }
        clearTimeout(slowLoadTimer);
        setRows(rowList);
        setLoading(false);
      })
      .catch((err) => {
        clearTimeout(slowLoadTimer);
        setError(err.friendlyMessage || err?.response?.data?.detail || 'Unable to load consultations.');
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchConsultationsData();
  }, []);

  const confirmDelete = async () => {
    if (!deleteModal) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteConsultation(deleteModal.id);
      await refreshConsultations();
      fetchConsultationsData();
      setDeleteModal(null);
    } catch (err: any) {
      setDeleteError(err?.response?.data?.detail || err?.message || 'Failed to delete consultation.');
    } finally {
      setDeleting(false);
    }
  };

  if (contextLoading || loading) return <LoadingState message={loadingText} />;
  if (error) return <ErrorState message={error} onRetry={fetchConsultationsData} />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in fade-in zoom-in-95 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Database size={24} className="text-blue-600" strokeWidth={2.5} /> Consultation Datasets
          </h2>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Manage public consultation repositories, stakeholder comments, and policy drafts
          </p>
        </div>

        <Link
          to="/upload"
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-gray-100 to-[#f8eed4] hover:gradient-to-r from-gray-100 to-[#f8eed4] text-[#000000] text-sm font-bold px-4 py-2 rounded-md transition-colors shadow-sm active:scale-95"
        >
          <Plus size={16} strokeWidth={2.5} /> Upload New Dataset
        </Link>
      </div>

      {/* Consultations Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse table-fixed">
            <colgroup>
              <col style={{ width: '32%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '16%' }} />
            </colgroup>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-4 px-5 text-left text-slate-500 font-bold uppercase tracking-wider text-[11px]">Consultation / Title</th>
                <th className="py-4 px-5 text-center text-slate-500 font-bold uppercase tracking-wider text-[11px]">Comments</th>
                <th className="py-4 px-5 text-center text-slate-500 font-bold uppercase tracking-wider text-[11px]">Positive</th>
                <th className="py-4 px-5 text-center text-slate-500 font-bold uppercase tracking-wider text-[11px]">Negative</th>
                <th className="py-4 px-5 text-center text-slate-500 font-bold uppercase tracking-wider text-[11px]">Versions</th>
                <th className="py-4 px-5 text-center text-slate-500 font-bold uppercase tracking-wider text-[11px]">Status</th>
                <th className="py-4 px-5 text-right text-slate-500 font-bold uppercase tracking-wider text-[11px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center">
                      <Database className="w-10 h-10 text-slate-200 mb-3" />
                      <p className="text-sm font-bold text-slate-500">No consultation datasets found.</p>
                      <Link to="/upload" className="text-xs font-bold text-blue-600 mt-2 hover:underline">Upload a CSV to get started.</Link>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map(({ consultation: c, dash }) => {
                  const isSelected = selectedConsultationId === c.id;
                  const total = dash ? dash.kpis.total : (c.total_comments || 0);
                  const pos = dash ? `${dash.kpis.positive_pct}%` : `${c.positive_pct || 0}%`;
                  const neg = dash ? `${dash.kpis.negative_pct}%` : `${c.negative_pct || 0}%`;
                  const versions = dash ? dash.versions.map((v) => v.version_number).join(', ') : 'v1.0';

                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-slate-50 transition-colors group ${
                        isSelected ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      <td className="py-4 px-5">
                        <div>
                          <Link
                            to={`/consultations/${c.id}`}
                            className={`font-bold text-sm tracking-tight transition-colors ${isSelected ? 'text-blue-700' : 'text-slate-900 group-hover:text-blue-700'}`}
                          >
                            {c.title}
                          </Link>
                          <div className="flex items-center gap-2 mt-1 font-mono text-[11px] font-bold text-slate-400">
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 border border-slate-200">#{c.id}</span>
                            {c.created_at && <span>{new Date(c.created_at).toLocaleDateString()}</span>}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-5 text-center font-mono text-slate-700 font-bold text-sm">
                        {total?.toLocaleString() || 0}
                      </td>

                      <td className="py-4 px-5 text-center font-mono text-emerald-600 font-bold text-sm">
                        {pos}
                      </td>

                      <td className="py-4 px-5 text-center font-mono text-rose-600 font-bold text-sm">
                        {neg}
                      </td>

                      <td className="py-4 px-5 text-center font-mono text-xs font-bold text-slate-500">
                        {versions}
                      </td>

                      <td className="py-4 px-5 text-center">
                        <span className={`px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-widest ${isSelected ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                          {c.status}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-3">
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-100 px-3 py-1.5 rounded-md">
                              <Check size={14} strokeWidth={3} /> Selected
                            </span>
                          ) : (
                            <button
                              onClick={() => setSelectedConsultationId(c.id)}
                              className="text-xs font-bold text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-300 hover:bg-blue-50 px-3 py-1.5 rounded-md transition-all active:scale-95"
                            >
                              Select
                            </button>
                          )}

                          <Link
                            to={`/consultations/${c.id}`}
                            className="text-slate-400 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 p-1.5 rounded-md transition-colors"
                            title="View Consultation Summary"
                          >
                            <LayoutDashboard size={16} strokeWidth={2.5} />
                          </Link>

                          <button
                            onClick={() => setDeleteModal({ id: c.id, title: c.title })}
                            className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-1.5 rounded-md transition-colors"
                            title={`Delete dataset #${c.id}`}
                          >
                            <Trash2 size={16} strokeWidth={2.5} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-md mx-4 p-6 space-y-6 scale-in-95">
            <div className="flex items-start gap-4">
              <div className="shrink-0 w-12 h-12 rounded-full bg-rose-100 border border-rose-200 flex items-center justify-center">
                <Trash2 size={20} className="text-rose-600" strokeWidth={2.5} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">Delete Dataset?</h3>
                <p className="text-sm font-medium text-slate-500 mt-1.5 leading-relaxed">
                  This will permanently delete <span className="font-bold text-slate-800">"{deleteModal.title}"</span> (#{deleteModal.id}) along with all its comments, analyses, and versions. This action cannot be undone.
                </p>
              </div>
            </div>

            {deleteError && (
              <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-4 py-3">
                {deleteError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => { setDeleteModal(null); setDeleteError(null); }}
                disabled={deleting}
                className="text-sm font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 px-5 py-2.5 rounded-md transition-all active:scale-95 disabled:opacity-50 shadow-sm"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 border border-transparent px-5 py-2.5 rounded-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 shadow-sm shadow-rose-600/20"
              >
                {deleting ? (
                  <>
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Deleting…
                  </>
                ) : (
                  <><Trash2 size={16} strokeWidth={2.5} /> Delete Permanently</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
