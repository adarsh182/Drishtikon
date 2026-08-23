import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getConsultations, getDashboard, deleteConsultation } from '../services/api';
import type { Consultation, DashboardData } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { Check, ArrowRight, Plus, Trash2 } from 'lucide-react';

interface ConsultationRowData {
  consultation: Consultation;
  dash?: DashboardData;
}

export default function Consultations() {
  const { selectedConsultationId, setSelectedConsultationId, refreshConsultations, loading: contextLoading } = useConsultation();
  const [rows, setRows] = useState<ConsultationRowData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [loadingText, setLoadingText] = useState<string>('Connecting to PolicyLens analysis server...');

  // Delete confirmation modal state
  const [deleteModal, setDeleteModal] = useState<{ id: number; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchConsultationsData = () => {
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to PolicyLens analysis server...');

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
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Consultation Datasets</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage public consultation repositories, stakeholder comments, and policy drafts
          </p>
        </div>

        <Link
          to="/upload"
          className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-3.5 py-2 rounded transition-colors shadow-sm self-start sm:self-auto"
        >
          <Plus size={13} /> Upload New Dataset
        </Link>
      </div>

      {/* Consultations Management Table */}
      <div className="bg-white border border-slate-200 rounded overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[800px]">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 w-1/3">Consultation Title</th>
                <th className="py-2.5 px-4 text-center">Comments</th>
                <th className="py-2.5 px-4 text-center">Positive %</th>
                <th className="py-2.5 px-4 text-center">Negative %</th>
                <th className="py-2.5 px-4 text-center">Versions</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No consultation datasets found. Upload a CSV to begin.
                  </td>
                </tr>
              ) : (
                rows.map(({ consultation: c, dash }) => {
                  const isSelected = selectedConsultationId === c.id;
                  const total = dash ? dash.kpis.total.toLocaleString() : '—';
                  const pos = dash ? `${dash.kpis.positive_pct}%` : '—';
                  const neg = dash ? `${dash.kpis.negative_pct}%` : '—';
                  const versions = dash ? dash.versions.map((v) => v.version_number).join(' → ') : '—';

                  return (
                    <tr
                      key={c.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isSelected ? 'bg-slate-50/60' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {isSelected ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-900" title="Active Dataset" />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-transparent" />
                          )}
                          <div>
                            <Link
                              to={`/consultations/${c.id}`}
                              className="font-semibold text-slate-900 hover:text-blue-700 block"
                            >
                              {c.title}
                            </Link>
                            <span className="text-[11px] text-slate-500 block truncate max-w-sm">
                              {c.description || `ID: #${c.id}`}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center font-medium text-slate-800">
                        {total}
                      </td>

                      <td className="py-3 px-4 text-center font-medium text-emerald-700">
                        {pos}
                      </td>

                      <td className="py-3 px-4 text-center font-medium text-rose-700">
                        {neg}
                      </td>

                      <td className="py-3 px-4 text-center font-mono text-[11px] text-slate-600">
                        {versions}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 text-slate-700 capitalize font-medium">
                          {c.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-900 bg-slate-200/70 px-2 py-1 rounded">
                              <Check size={11} /> Selected
                            </span>
                          ) : (
                            <button
                              onClick={() => setSelectedConsultationId(c.id)}
                              className="text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 hover:bg-slate-100 px-2.5 py-1 rounded transition-colors"
                            >
                              Select
                            </button>
                          )}

                          <Link
                            to={`/consultations/${c.id}`}
                            className="text-blue-700 hover:text-blue-900 font-medium inline-flex items-center"
                            title="View Consultation Summary"
                          >
                            <ArrowRight size={13} />
                          </Link>

                          <button
                            onClick={() => setDeleteModal({ id: c.id, title: c.title })}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors ml-1"
                            title={`Delete dataset #${c.id}`}
                          >
                            <Trash2 size={13} />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-lg border border-slate-200 shadow-xl w-full max-w-md mx-4 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center">
                <Trash2 size={16} className="text-rose-600" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Delete Dataset?</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  This will permanently delete <span className="font-semibold text-slate-800">"{deleteModal.title}"</span> (#{deleteModal.id}) along with all its comments, analyses, and versions. This action cannot be undone.
                </p>
              </div>
            </div>

            {deleteError && (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded px-3 py-2">
                {deleteError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => { setDeleteModal(null); setDeleteError(null); }}
                disabled={deleting}
                className="text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 px-3.5 py-2 rounded transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 px-3.5 py-2 rounded transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Deleting…
                  </>
                ) : (
                  <><Trash2 size={12} /> Delete Permanently</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
