import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquare,
  AlertTriangle,
  GitCompare,
  Upload,
  FileText,
  ChevronDown,
  Menu,
  X,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useConsultation } from '../context/ConsultationContext';
import { deleteConsultation } from '../services/api';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/evolution', label: 'Policy Evolution', icon: GitCompare },
  { to: '/issues', label: 'Issues & Evidence', icon: AlertTriangle },
  { to: '/comments', label: 'Comments', icon: MessageSquare },
  { to: '/consultations', label: 'Consultations', icon: FileText },
  { to: '/upload', label: 'Upload CSV', icon: Upload },
];

export default function Layout() {
  const { consultations, selectedConsultationId, setSelectedConsultationId, refreshConsultations } = useConsultation();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [datasetToDeleteId, setDatasetToDeleteId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConsultationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'new') {
      navigate('/upload');
      setMobileMenuOpen(false);
    } else if (val === 'delete') {
      setDatasetToDeleteId(selectedConsultationId ?? (consultations[0]?.id ?? null));
      setDeleteError(null);
      setDeleteModalOpen(true);
      setMobileMenuOpen(false);
    } else if (val) {
      setSelectedConsultationId(Number(val));
    }
  };

  const handleConfirmDelete = async () => {
    if (!datasetToDeleteId) return;
    try {
      setIsDeleting(true);
      setDeleteError(null);
      await deleteConsultation(datasetToDeleteId);
      await refreshConsultations();
      setDeleteModalOpen(false);
    } catch (err: any) {
      setDeleteError(err?.response?.data?.detail || err?.message || 'Failed to delete dataset');
    } finally {
      setIsDeleting(false);
    }
  };

  const Branding = () => (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-8 h-8">
          <circle cx="18" cy="18" r="16.5" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="18" cy="18" r="14" stroke="#64748b" strokeWidth="1.2" />
          <path d="M18 4V8M18 28V32M4 18H8M28 18H32M8.1 8.1L11 11M25 25L27.9 27.9M8.1 27.9L11 25M25 11L27.9 8.1" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="18" cy="18" r="7" fill="#0f172a" stroke="#d97706" strokeWidth="1.4" />
          <circle cx="18" cy="18" r="2.8" fill="#f59e0b" />
        </svg>
      </div>
      <div>
        <div className="flex items-baseline gap-1.5">
          <h1 className="text-sm font-semibold tracking-wider text-white uppercase font-sans">
            Drishtikon
          </h1>
          <span className="text-[10px] font-medium text-amber-500 font-sans tracking-normal">
            दृष्टिकोण
          </span>
        </div>
        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
          E-Consultation Analytics · MCA
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900 font-sans antialiased">
      {/* Mobile Top Header */}
      <header className="lg:hidden flex items-center justify-between bg-slate-900 px-4 py-3 border-b border-slate-800 shrink-0">
        <Branding />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-slate-300 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      {/* Sidebar Navigation */}
      <aside
        className={`${
          mobileMenuOpen ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-60 bg-slate-900 text-slate-300 flex-col flex-shrink-0 border-r border-slate-800 z-50 absolute lg:static top-[60px] lg:top-0 bottom-0 overflow-y-auto`}
      >
        {/* Desktop Institutional Branding Header */}
        <div className="hidden lg:flex p-4 border-b border-slate-800 items-center gap-3">
          <Branding />
        </div>

        {/* Compact Dataset Selector */}
        <div className="px-4 lg:px-3 py-3 lg:py-2.5 border-b border-slate-800">
          <div className="flex items-center justify-between mb-1.5 lg:mb-1">
            <label htmlFor="active-dataset" className="block text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              Active Dataset
            </label>
            {consultations.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDatasetToDeleteId(selectedConsultationId ?? consultations[0]?.id);
                  setDeleteError(null);
                  setDeleteModalOpen(true);
                }}
                className="text-slate-500 hover:text-rose-400 p-0.5 rounded transition-colors"
                title="Delete dataset"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
          <div className="relative">
            <select
              id="active-dataset"
              value={selectedConsultationId ?? ''}
              onChange={handleConsultationChange}
              className="w-full bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm lg:text-xs rounded px-3 lg:px-2.5 py-2 lg:py-1.5 pr-8 appearance-none focus:outline-none focus:ring-1 focus:ring-slate-400 cursor-pointer truncate"
            >
              {consultations.length === 0 ? (
                <option value="">No consultations loaded</option>
              ) : (
                consultations.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} · {c.title}
                  </option>
                ))
              )}
              <option value="new">+ Upload new dataset</option>
              {consultations.length > 0 && (
                <option value="delete">🗑 Delete dataset...</option>
              )}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 lg:right-2 top-2.5 lg:top-2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 lg:p-2.5 space-y-1 lg:space-y-0.5" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 lg:gap-2.5 px-3 py-2.5 lg:py-2 rounded text-sm lg:text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-800 text-white font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`
              }
            >
              <Icon size={18} className="shrink-0 text-slate-400 lg:w-[15px] lg:h-[15px]" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Page Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </div>
      </main>

      {/* Delete Dataset Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-rose-100 text-rose-600 shrink-0">
                <Trash2 size={20} />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-slate-900">Delete Consultation Dataset</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Select the dataset you want to permanently remove.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2.5 rounded">
                {deleteError}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="delete-dataset-select" className="block text-xs font-medium text-slate-700">
                Dataset to Delete:
              </label>
              <select
                id="delete-dataset-select"
                value={datasetToDeleteId ?? ''}
                onChange={(e) => setDatasetToDeleteId(Number(e.target.value))}
                className="w-full border border-slate-300 rounded px-3 py-2 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-rose-500"
              >
                {consultations.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} · {c.title}
                  </option>
                ))}
              </select>

              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5 flex items-start gap-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                <span>
                  This will permanently delete this dataset, including all comments, versions, issues, and AI sentiment data. This action cannot be undone.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
                className="px-3.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting || !datasetToDeleteId}
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 rounded text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                {isDeleting && <Loader2 size={13} className="animate-spin" />}
                {isDeleting ? 'Deleting...' : 'Delete Dataset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
