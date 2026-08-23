import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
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
  { to: '/', label: 'Ingest Dataset', icon: Upload, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/evolution', label: 'Policy Evolution', icon: GitCompare },
  { to: '/issues', label: 'Issues & Evidence', icon: AlertTriangle },
  { to: '/comments', label: 'Comments', icon: MessageSquare },
  { to: '/consultations', label: 'Consultations', icon: FileText },
];

export default function Layout() {
  const { consultations, selectedConsultationId, setSelectedConsultationId, refreshConsultations } = useConsultation();
  const navigate = useNavigate();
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
    <div className="flex items-center gap-3 px-1">
      <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center bg-slate-900 rounded-md shadow-sm">
        <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-6 h-6">
          <circle cx="18" cy="18" r="16.5" stroke="#475569" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="18" cy="18" r="14" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M18 4V8M18 28V32M4 18H8M28 18H32M8.1 8.1L11 11M25 25L27.9 27.9M8.1 27.9L11 25M25 11L27.9 8.1" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="18" cy="18" r="7" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.4" />
          <circle cx="18" cy="18" r="2.8" fill="#fbbf24" />
        </svg>
      </div>
      <div>
        <div className="flex items-baseline gap-1.5">
          <h1 className="text-sm font-bold tracking-tight text-slate-900 uppercase font-sans">
            Drishtikon
          </h1>
          <span className="text-[10px] font-bold text-amber-600 font-sans tracking-normal">
            दृष्टिकोण
          </span>
        </div>
        <p className="text-[9px] uppercase tracking-widest text-slate-500 font-semibold mt-0.5">
          E-Consultation Analytics
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900 font-sans antialiased">
      {/* Mobile Top Header */}
      <header className="lg:hidden flex items-center justify-between bg-white px-4 py-3 border-b border-slate-200 shrink-0 shadow-sm">
        <Branding />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-slate-500 hover:text-slate-900 p-1.5 rounded-md hover:bg-slate-100 transition-colors"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {/* Sidebar Navigation */}
      <aside
        className={`${
          mobileMenuOpen ? 'flex' : 'hidden'
        } lg:flex w-full lg:w-64 bg-white text-slate-600 flex-col flex-shrink-0 border-r border-slate-200 z-50 absolute lg:static top-[62px] lg:top-0 bottom-0 overflow-y-auto shadow-[1px_0_10px_rgba(0,0,0,0.02)]`}
      >
        {/* Desktop Institutional Branding Header */}
        <div className="hidden lg:flex p-5 border-b border-slate-100 items-center gap-3">
          <Branding />
        </div>

        {/* Compact Dataset Selector */}
        <div className="px-4 lg:px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="active-dataset" className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">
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
                className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors hover:bg-rose-50"
                title="Delete dataset"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          <div className="relative">
            <select
              id="active-dataset"
              value={selectedConsultationId ?? ''}
              onChange={handleConsultationChange}
              className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-medium rounded-md px-3 py-2 pr-8 appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 cursor-pointer truncate transition-colors shadow-sm"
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
            </select>
            <ChevronDown
              size={15}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 lg:p-4 space-y-1 flex-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 shadow-[inset_3px_0_0_0_#4f46e5]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 hover:shadow-[inset_3px_0_0_0_#cbd5e1]'
                }`
              }
            >
              <Icon size={18} className="shrink-0" strokeWidth={2.5} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-slate-50/50">
        {/* Page Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </div>
      </main>

      {/* Delete Dataset Confirmation Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-full bg-rose-50 text-rose-600 shrink-0 ring-1 ring-rose-100">
                <Trash2 size={24} strokeWidth={2} />
              </div>
              <div className="flex-1 pt-1">
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">Delete Dataset</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                  Select the dataset you want to permanently remove from the system.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium p-3 rounded-lg">
                {deleteError}
              </div>
            )}

            <div className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-100">
              <label htmlFor="delete-dataset-select" className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Select Dataset
              </label>
              <div className="relative">
                <select
                  id="delete-dataset-select"
                  value={datasetToDeleteId ?? ''}
                  onChange={(e) => setDatasetToDeleteId(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-md px-3 py-2.5 text-sm font-medium text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 appearance-none shadow-sm"
                >
                  {consultations.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.id} · {c.title}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>

              <div className="text-xs text-amber-800 bg-amber-50/50 border border-amber-200/50 rounded-md p-3 flex items-start gap-2.5 mt-3">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                <span className="leading-relaxed font-medium">
                  This action is permanent and will destroy all associated comments, issues, and tracking data.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting || !datasetToDeleteId}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-lg text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 transition-all shadow-sm shadow-rose-600/20 disabled:opacity-50 flex items-center gap-2"
              >
                {isDeleting && <Loader2 size={16} className="animate-spin" />}
                {isDeleting ? 'Deleting...' : 'Confirm Deletion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
