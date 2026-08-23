import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getComments, getVersions, getIssues, getStakeholders, translateComment } from '../services/api';
import type { Comment, Version, Issue } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { sentimentColor } from '../utils/format';
import { Search, ChevronLeft, ChevronRight, X, ArrowRight, ExternalLink, MessageSquare, Filter, Languages, Sparkles, Loader2, Check } from 'lucide-react';

const LANG_OPTIONS = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi (हिन्दी)' },
  { code: 'ta', name: 'Tamil (தமிழ்)' },
  { code: 'mr', name: 'Marathi (मराठी)' },
  { code: 'gu', name: 'Gujarati (ગુજરાતી)' },
  { code: 'bn', name: 'Bengali (বাংলা)' },
  { code: 'te', name: 'Telugu (తెలుగు)' },
  { code: 'kn', name: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml', name: 'Malayalam (മലയാളം)' },
  { code: 'pa', name: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'hinglish', name: 'Hinglish' },
  { code: 'mixed', name: 'Mixed' },
];

const LANG_NAMES: Record<string, string> = {
  en: 'English (en)',
  hi: 'Hindi (हिन्दी)',
  hinglish: 'Hinglish',
  mixed: 'Mixed',
  ta: 'Tamil (தமிழ்)',
  mr: 'Marathi (मराठी)',
  gu: 'Gujarati (ગુજરાતી)',
  bn: 'Bengali (বাংলা)',
  te: 'Telugu (తెలుగు)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  unknown: 'Unspecified',
};

function highlightText(text: string, query: string) {
  if (!query || !query.trim()) return text;
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return text;
  const regexPattern = `(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
  const parts = text.split(new RegExp(regexPattern, 'gi'));
  return parts.map((part, i) =>
    terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
      <mark key={i} className="bg-amber-200 text-amber-900 font-bold px-0.5 rounded-sm">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export default function Comments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedConsultationId, selectedConsultation, loading: contextLoading } = useConsultation();

  const [searchInput, setSearchInput] = useState<string>(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState<string>(searchParams.get('search') || '');
  const [version, setVersion] = useState<string>(searchParams.get('version') || '');
  const [sentiment, setSentiment] = useState<string>(searchParams.get('sentiment') || '');
  const [stakeholder, setStakeholder] = useState<string>(searchParams.get('stakeholder') || '');
  const [issue, setIssue] = useState<string>(searchParams.get('issue') || '');
  const [language, setLanguage] = useState<string>(searchParams.get('language') || '');
  const [section, setSection] = useState<string>(searchParams.get('section') || '');
  const [page, setPage] = useState<number>(Number(searchParams.get('page')) || 1);

  const [comments, setComments] = useState<Comment[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [versionsList, setVersionsList] = useState<Version[]>([]);
  const [issuesList, setIssuesList] = useState<Issue[]>([]);
  const [stakeholderOptions, setStakeholderOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Debounce search input by 300ms for fluid live searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Slide-over drawer state
  const [selectedComment, setSelectedComment] = useState<Comment | null>(null);
  const [translating, setTranslating] = useState<Set<number>>(new Set());
  const [translationError, setTranslationError] = useState<string | null>(null);

  const handleTranslate = async (e: React.MouseEvent, id: number, currentComment: Comment) => {
    e.stopPropagation();
    
    if (!currentComment.english_translation) {
      try {
        setTranslationError(null);
        setTranslating(prev => new Set(prev).add(id));
        const res = await translateComment(id);
        if (res.translation) {
          setComments(prev => prev.map(c => c.id === id ? { ...c, english_translation: res.translation } : c));
          setSelectedComment(prev => (prev && prev.id === id ? { ...prev, english_translation: res.translation } : prev));
        }
      } catch {
        setTranslationError('Translation is unavailable right now. Please try again shortly.');
      } finally {
        setTranslating(prev => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    }
  };

  useEffect(() => {
    if (!selectedConsultationId) return;
    getVersions(selectedConsultationId).then(setVersionsList).catch(() => {});
    getIssues(selectedConsultationId).then(setIssuesList).catch(() => {});
    getStakeholders(selectedConsultationId)
      .then((data) => setStakeholderOptions(data.stakeholders.map((item) => item.stakeholder)))
      .catch(() => setStakeholderOptions([]));
  }, [selectedConsultationId]);

  const [loadingText, setLoadingText] = useState<string>('Connecting to Drishtikon analysis server...');

  const fetchCommentsData = useCallback(() => {
    if (!selectedConsultationId) return;
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to Drishtikon analysis server...');

    const slowLoadTimer = setTimeout(() => {
      setLoadingText('The analysis server is starting. This may take a few moments.');
    }, 2500);

    const queryParams: Record<string, string | number> = {
      consultation_id: selectedConsultationId,
      page,
      page_size: 20,
    };
    if (debouncedSearch.trim()) queryParams.search = debouncedSearch.trim();
    if (version) queryParams.version = version;
    if (sentiment) queryParams.sentiment = sentiment;
    if (stakeholder) queryParams.stakeholder = stakeholder;
    if (issue) queryParams.issue = issue;
    if (language) queryParams.language = language;
    if (section.trim()) queryParams.section = section.trim();

    getComments(selectedConsultationId, queryParams)
      .then((res) => {
        clearTimeout(slowLoadTimer);
        setComments(res.items);
        setTotal(res.total);
        setLoading(false);
      })
      .catch((err) => {
        clearTimeout(slowLoadTimer);
        setError(err.friendlyMessage || err?.response?.data?.detail || 'Unable to load comments.');
        setLoading(false);
      });
  }, [selectedConsultationId, page, debouncedSearch, version, sentiment, stakeholder, issue, language, section]);

  useEffect(() => {
    if (!selectedConsultationId) {
      if (!contextLoading) setLoading(false);
      return;
    }
    fetchCommentsData();
  }, [selectedConsultationId, contextLoading, fetchCommentsData]);

  // Handle ESC key to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedComment(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setVersion('');
    setSentiment('');
    setStakeholder('');
    setIssue('');
    setLanguage('');
    setSection('');
    setPage(1);
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(searchInput || version || sentiment || stakeholder || issue || language || section);

  if (contextLoading) return <LoadingState message={loadingText} />;
  if (error) return <ErrorState message={error} onRetry={fetchCommentsData} />;
  if (!selectedConsultationId) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-10 text-center max-w-md mx-auto mt-12 shadow-sm animate-in fade-in zoom-in-95">
        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
          <MessageSquare className="text-slate-400" size={32} />
        </div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">No Consultation Selected</h2>
        <p className="text-sm font-medium text-slate-500 mt-2 mb-6">
          Please select or upload a consultation to browse comments.
        </p>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          Upload Consultation CSV
        </Link>
      </div>
    );
  }

  const totalPages = Math.ceil(total / 20) || 1;

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in slide-in-from-bottom-2 fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4 bg-transparent">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            Comments Record
          </h2>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Public feedback submissions for{' '}
            <strong className="font-bold text-slate-800">{selectedConsultation?.title || `Consultation #${selectedConsultationId}`}</strong>
          </p>
        </div>
        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest bg-white border border-slate-200 px-3 py-1.5 rounded-md shadow-sm">
          {total.toLocaleString()} Submissions
        </div>
      </div>

      {/* Compact Filter Bar with Live Instant Search */}
      <div className="bg-white p-4 border border-slate-200 rounded-lg shadow-sm space-y-4">
        <div className="relative w-full">
          <Search size={18} className="absolute left-3.5 top-3 text-slate-400" strokeWidth={2.5} />
          <input
            type="text"
            placeholder="Live search comment text, translation, issue, stakeholder, section, or ID (#436)..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-md text-sm font-medium focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-slate-400"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-2.5 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              title="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-2">
            <Filter size={12} strokeWidth={2.5} /> Filters
          </div>
          
          <select
            value={version}
            onChange={(e) => { setVersion(e.target.value); setPage(1); }}
            className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-slate-700 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition-colors"
          >
            <option value="">All Versions</option>
            {versionsList.map((v) => (
              <option key={v.id} value={v.version_number}>
                {v.version_number} ({v.comment_count})
              </option>
            ))}
          </select>

          <select
            value={sentiment}
            onChange={(e) => { setSentiment(e.target.value); setPage(1); }}
            className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-slate-700 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition-colors"
          >
            <option value="">All Sentiments</option>
            <option value="Positive">Positive</option>
            <option value="Neutral">Neutral</option>
            <option value="Negative">Negative</option>
          </select>

          <select
            value={issue}
            onChange={(e) => { setIssue(e.target.value); setPage(1); }}
            className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-slate-700 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition-colors max-w-[200px] truncate"
          >
            <option value="">All Issues</option>
            {issuesList.map((i) => (
              <option key={i.issue} value={i.issue}>
                {i.issue}
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => { setLanguage(e.target.value); setPage(1); }}
            className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-slate-700 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition-colors"
          >
            <option value="">All Languages</option>
            {LANG_OPTIONS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={stakeholder}
            onChange={(e) => { setStakeholder(e.target.value); setPage(1); }}
            className="bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-slate-700 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 transition-colors"
          >
            <option value="">All Stakeholders</option>
            {stakeholderOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="flex items-center justify-center gap-1 text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ml-auto"
            >
              <X size={14} strokeWidth={2.5} /> Clear All
            </button>
          )}
        </div>
      </div>

      {/* Research-Grade Comments Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-12">
            <svg className="animate-spin w-8 h-8 mb-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            <span className="text-sm font-bold uppercase tracking-widest">Loading Records...</span>
          </div>
        ) : comments.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
            <MessageSquare size={32} className="text-slate-200 mb-3" />
            <span className="text-sm font-bold text-slate-500">No comments found matching filters.</span>
          </div>
        ) : (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-sm min-w-[900px] table-fixed">
              <colgroup>
                <col style={{ width: '6%' }} />
                <col style={{ width: '34%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '8%' }} />
              </colgroup>
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 text-center">ID</th>
                  <th className="py-3 px-4">Verbatim</th>
                  <th className="py-3 px-4 text-center">Sentiment</th>
                  <th className="py-3 px-4">Issue Focus</th>
                  <th className="py-3 px-4 text-center">Draft</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Section</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comments.map((c) => {
                  const isSelected = selectedComment?.id === c.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedComment(c)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className={`py-4 px-4 text-center font-mono text-slate-400 font-bold text-xs ${isSelected ? 'border-l-4 border-blue-600' : 'border-l-4 border-transparent'}`}>
                        #{c.id}
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-start gap-2">
                          {c.detected_language && c.detected_language !== 'en' && (
                            <span className="shrink-0 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-500 border border-slate-200 mt-0.5">
                              {c.detected_language}
                            </span>
                          )}
                          <p className={`text-sm leading-relaxed font-serif line-clamp-2 ${isSelected ? 'text-blue-950 font-medium' : 'text-slate-800'}`}>
                            "{highlightText(c.text, debouncedSearch)}"
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-sm font-bold uppercase tracking-widest shadow-sm ${sentimentColor(c.sentiment)}`}>
                          {c.sentiment || 'Neutral'}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-slate-800 font-bold text-xs">
                        {c.issue || <span className="text-slate-400 font-medium italic">General Feedback</span>}
                      </td>
                      <td className="py-4 px-4 text-center font-mono text-slate-700 font-bold text-xs whitespace-nowrap">
                        {c.version || 'v1.0'}
                      </td>
                      <td className="py-4 px-4 text-slate-600 font-medium text-xs">
                        {c.stakeholder_type || '—'}
                      </td>
                      <td className="py-4 px-4 text-slate-600 font-medium text-xs">
                        {c.section || '—'}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedComment(c);
                          }}
                          className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center justify-end gap-1 transition-colors ml-auto"
                        >
                          Inspect <ArrowRight size={14} strokeWidth={2.5} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Compact Pagination Bar */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest bg-slate-50">
            <span className="text-slate-500">
              Rows {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total.toLocaleString()}
            </span>
            <div className="flex items-center gap-3">
              <span className="px-2 font-bold text-slate-700 font-mono">
                P. {page} / {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-md disabled:opacity-50 hover:bg-slate-100 transition-all flex items-center gap-1 shadow-sm active:scale-95 text-slate-700"
                >
                  <ChevronLeft size={14} strokeWidth={2.5} /> Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-md disabled:opacity-50 hover:bg-slate-100 transition-all flex items-center gap-1 shadow-sm active:scale-95 text-slate-700"
                >
                  Next <ChevronRight size={14} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over Drawer for Comment Inspection */}
      {selectedComment && (
        <>
          {/* Backdrop */}
          <div
            onClick={() => setSelectedComment(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 transition-opacity animate-in fade-in duration-200"
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <aside
            className="fixed inset-y-0 right-0 z-50 w-full sm:w-[500px] bg-white shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300"
            role="dialog"
            aria-modal="true"
            aria-label={`Comment Record #${selectedComment.id}`}
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
              <div className="flex items-center gap-3 pl-2">
                <span className="text-sm font-bold text-slate-900 tracking-tight">
                  Record #{selectedComment.id}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-sm font-bold uppercase tracking-widest shadow-sm ${sentimentColor(selectedComment.sentiment)}`}>
                  {selectedComment.sentiment || 'Neutral'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/comments/${selectedComment.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors border border-transparent hover:border-blue-100"
                  title="Open direct permanent link in new tab"
                >
                  <ExternalLink size={16} strokeWidth={2.5} />
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedComment(null)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors border border-transparent hover:border-rose-100"
                  title="Close (ESC)"
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Verbatim Comment Text Block (Always untouched original text) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <MessageSquare size={12} /> Verbatim Submission
                  </label>
                  {selectedComment.detected_language && selectedComment.detected_language !== 'en' && (
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-sm">
                      Original ({LANG_NAMES[selectedComment.detected_language] || selectedComment.detected_language})
                    </span>
                  )}
                </div>
                <blockquote className="text-base text-slate-900 font-serif leading-relaxed pl-4 border-l-4 border-slate-400 bg-slate-50 p-4 rounded-r-md">
                  "{highlightText(selectedComment.text, debouncedSearch)}"
                </blockquote>
              </div>

              {/* Translation in place of Extracted Argument */}
              {selectedComment.detected_language && selectedComment.detected_language !== 'en' ? (
                <div className="bg-blue-50/60 border border-blue-100 rounded-lg p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-blue-900 flex items-center gap-1.5">
                      <Languages size={14} className="text-blue-600" /> English Translation
                    </span>
                    {selectedComment.english_translation ? (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md uppercase tracking-wider flex items-center gap-1 shadow-sm">
                        <Check size={12} strokeWidth={2.5} /> Translated
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleTranslate(e, selectedComment.id, selectedComment)}
                        disabled={translating.has(selectedComment.id)}
                        className="text-[10px] font-bold text-blue-700 hover:text-white hover:bg-blue-600 uppercase tracking-widest transition-all bg-white border border-blue-200 px-3 py-1 rounded-md disabled:opacity-50 shadow-sm active:scale-95 flex items-center gap-1.5"
                      >
                        {translating.has(selectedComment.id) ? (
                          <>
                            <Loader2 size={12} className="animate-spin text-blue-600" />
                            <span>Translating...</span>
                          </>
                        ) : (
                          <>
                            <Languages size={12} />
                            <span>Translate to English</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {translating.has(selectedComment.id) ? (
                    <div className="bg-white/90 border border-blue-100 rounded-md p-4 space-y-2.5 shadow-sm animate-pulse">
                      <div className="flex items-center gap-2 text-blue-700 text-xs font-bold uppercase tracking-wider">
                        <Sparkles size={14} className="animate-spin text-blue-600" />
                        <span>Translating {LANG_NAMES[selectedComment.detected_language || 'en'] || selectedComment.detected_language} text...</span>
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <div className="h-2.5 bg-blue-100/80 rounded w-full animate-pulse" />
                        <div className="h-2.5 bg-blue-100/60 rounded w-4/5 animate-pulse" />
                      </div>
                    </div>
                  ) : selectedComment.english_translation ? (
                    <blockquote className="text-sm text-blue-950 font-serif italic leading-relaxed pl-3 border-l-2 border-blue-400 bg-white/70 p-3.5 rounded-r-md shadow-sm animate-in fade-in zoom-in-95 duration-200">
                      "{selectedComment.english_translation}"
                    </blockquote>
                  ) : (
                    <div className="text-xs text-blue-600/90 font-medium py-1">
                      Click <strong className="font-bold text-blue-800">"Translate to English"</strong> to view this submission in English.
                    </div>
                  )}
                  {translationError && (
                    <p role="alert" className="text-xs font-medium text-rose-700">
                      {translationError}
                    </p>
                  )}
                </div>
              ) : null}

              {/* Consultation Context & Analysis Attributes */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                  Analysis Metadata
                </h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Detected Language</span>
                    <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded-sm border border-slate-200 shadow-sm text-xs">
                      {LANG_NAMES[selectedComment.detected_language || 'en'] || selectedComment.detected_language || 'English'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Sentiment</span>
                    <span className="font-bold text-slate-900">{selectedComment.sentiment || 'Neutral'}</span>
                  </div>

                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Confidence Score</span>
                    <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-sm border border-blue-100">
                      {selectedComment.confidence != null ? `${Math.round(selectedComment.confidence * 100)}%` : '—'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Primary Issue</span>
                    <span className="font-bold text-slate-900 text-right">
                      {selectedComment.issue || 'General Feedback'}
                    </span>
                  </div>

                  {selectedComment.aspect && (
                    <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                      <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Policy Aspect</span>
                      <span className="font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-sm text-[11px] uppercase tracking-wider">
                        {selectedComment.aspect}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Draft Version</span>
                    <span className="font-mono font-bold text-slate-900">{selectedComment.version || 'v1.0'}</span>
                  </div>

                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Stakeholder</span>
                    <span className="font-bold text-slate-900">{selectedComment.stakeholder_type || 'Unspecified'}</span>
                  </div>

                  <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-md border border-slate-100">
                    <span className="text-slate-500 font-bold text-xs uppercase tracking-wider">Section Hit</span>
                    <span className="font-bold text-slate-900">{selectedComment.section || 'General'}</span>
                  </div>
                </div>

                {/* Link to Issue Evidence */}
                {selectedComment.issue && (
                  <div className="pt-4">
                    <Link
                      to={`/issues?issue=${encodeURIComponent(selectedComment.issue)}`}
                      className="flex items-center justify-center gap-2 w-full py-3 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white rounded-md font-bold text-sm border border-blue-200 hover:border-blue-600 transition-all shadow-sm active:scale-95"
                    >
                      Dive-Deeper <ArrowRight size={16} strokeWidth={2.5} />
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                Press <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded-sm text-slate-600 shadow-sm">ESC</kbd> to close
              </span>
              <button
                type="button"
                onClick={() => setSelectedComment(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-bold text-sm transition-all active:scale-95 shadow-sm"
              >
                Done
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
