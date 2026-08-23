import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getIssues, getComparison, getIssueDetail, getIssueEvidence } from '../services/api';
import type { Issue, ComparisonData, IssueDetail as IssueDetailType, Comment } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { priorityColor, statusColor, sentimentColor } from '../utils/format';
import { Search, ChevronLeft, ChevronRight, ExternalLink, AlertTriangle, Layers, BrainCircuit, Activity, Database, Users } from 'lucide-react';

export default function Issues() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { issueName: routeIssueName } = useParams();
  const { selectedConsultationId, selectedConsultation, loading: contextLoading } = useConsultation();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [comparison, setComparison] = useState<ComparisonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  // Selected Issue Master-Detail State
  const initialIssueParam = routeIssueName
    ? decodeURIComponent(routeIssueName)
    : searchParams.get('issue') || '';
  const [selectedIssueName, setSelectedIssueName] = useState<string>(initialIssueParam);
  const [selectedVersionFilter, setSelectedVersionFilter] = useState<string>(searchParams.get('version') || '');

  // Detail & Evidence State
  const [detail, setDetail] = useState<IssueDetailType | null>(null);
  const [evidence, setEvidence] = useState<{ total: number; items: Comment[] }>({ total: 0, items: [] });
  const [evidencePage, setEvidencePage] = useState<number>(1);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [evidenceLoading, setEvidenceLoading] = useState<boolean>(false);

  const [loadingText, setLoadingText] = useState<string>('Connecting to PolicyLens analysis server...');

  const fetchIssuesData = useCallback(() => {
    if (!selectedConsultationId) return;
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to PolicyLens analysis server...');

    const slowLoadTimer = setTimeout(() => {
      setLoadingText('The analysis server is starting. This may take a few moments.');
    }, 2500);

    Promise.all([
      getIssues(selectedConsultationId),
      getComparison(selectedConsultationId).catch(() => null),
    ])
      .then(([issuesRes, compRes]) => {
        clearTimeout(slowLoadTimer);
        setIssues(issuesRes);
        setComparison(compRes);
        setLoading(false);

        // Select initial issue
        if (issuesRes.length > 0) {
          setSelectedIssueName((prev) => {
            if (prev && issuesRes.some((i) => i.issue === prev)) {
              return prev;
            }
            return issuesRes[0].issue;
          });
        }
      })
      .catch((err) => {
        clearTimeout(slowLoadTimer);
        setError(err.friendlyMessage || err?.response?.data?.detail || 'Unable to load issues.');
        setLoading(false);
      });
  }, [selectedConsultationId]);

  // Load Issues and Comparison data
  useEffect(() => {
    if (!selectedConsultationId) {
      if (!contextLoading) setLoading(false);
      return;
    }
    fetchIssuesData();
  }, [selectedConsultationId, contextLoading, fetchIssuesData]);

  // Load selected issue detail and evidence
  useEffect(() => {
    if (!selectedConsultationId || !selectedIssueName) {
      setDetail(null);
      setEvidence({ total: 0, items: [] });
      return;
    }

    let active = true;
    setDetailLoading(true);

    getIssueDetail(selectedConsultationId, selectedIssueName)
      .then((res) => {
        if (active) {
          setDetail(res);
          setDetailLoading(false);
        }
      })
      .catch(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedConsultationId, selectedIssueName]);

  // Load evidence comments with version filter
  useEffect(() => {
    if (!selectedConsultationId || !selectedIssueName) return;

    let active = true;
    setEvidenceLoading(true);

    getIssueEvidence(selectedConsultationId, selectedIssueName, evidencePage)
      .then((res) => {
        if (active) {
          // If version filter active, filter client-side or display matching items
          const filteredItems = selectedVersionFilter
            ? res.items.filter((c) => c.version === selectedVersionFilter)
            : res.items;
          setEvidence({
            total: selectedVersionFilter ? filteredItems.length : res.total,
            items: filteredItems,
          });
          setEvidenceLoading(false);
        }
      })
      .catch(() => {
        if (active) setEvidenceLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedConsultationId, selectedIssueName, evidencePage, selectedVersionFilter]);

  const handleSelectIssue = (issueName: string) => {
    setSelectedIssueName(issueName);
    setEvidencePage(1);
    setSearchParams(selectedVersionFilter ? { issue: issueName, version: selectedVersionFilter } : { issue: issueName });
  };

  if (contextLoading || loading) return <LoadingState message={loadingText} />;
  if (error) return <ErrorState message={error} onRetry={fetchIssuesData} />;
  if (!selectedConsultationId) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-10 text-center max-w-md mx-auto mt-12 shadow-sm animate-in fade-in zoom-in-95">
        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
          <AlertTriangle className="text-slate-400" size={32} />
        </div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">No Consultation Selected</h2>
        <p className="text-sm font-medium text-slate-500 mt-2 mb-6">
          Please select or upload a consultation dataset to view identified issues.
        </p>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          Upload Consultation CSV
        </Link>
      </div>
    );
  }

  const evolutionMap = (comparison?.issue_evolution || []).reduce<Record<string, string>>((acc, curr) => {
    acc[curr.issue] = curr.status;
    return acc;
  }, {});

  const filteredIssues = issues.filter((i) => {
    const matchesSearch = i.issue.toLowerCase().includes(search.toLowerCase());
    const matchesPriority = priorityFilter === 'ALL' || i.priority_level.toUpperCase() === priorityFilter.toUpperCase();
    return matchesSearch && matchesPriority;
  });

  const totalEvidencePages = Math.ceil(evidence.total / 20) || 1;

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in slide-in-from-bottom-2 fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4 bg-transparent">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Issues & Evidence Review</h2>
            <span className="px-2 py-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded uppercase tracking-widest shadow-sm">
              {issues.length} Categories
            </span>
          </div>
          <p className="text-sm font-medium text-slate-500 mt-2 max-w-2xl">
            Master-detail review of stakeholder concern categories and supporting verbatim submissions for{' '}
            <strong className="font-bold text-slate-800">{selectedConsultation?.title || `Consultation #${selectedConsultationId}`}</strong>
          </p>
        </div>
      </div>

      {/* Master-Detail Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANE: Master Issue List (5 cols on lg) */}
        <div className={`lg:col-span-5 space-y-4 ${selectedIssueName ? 'hidden lg:block' : 'block'}`}>
          {/* Filter and Search Bar */}
          <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-sm space-y-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-2.5 text-slate-400" strokeWidth={2.5} />
              <input
                type="text"
                placeholder="Filter issue categories..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-md text-sm font-medium focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-md text-xs">
              {['ALL', 'High', 'Medium', 'Low'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPriorityFilter(p)}
                  className={`flex-1 py-1.5 text-center rounded-sm font-bold transition-all uppercase tracking-wider text-[10px] ${
                    priorityFilter === p
                      ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Issue Category Cards / Master List */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden divide-y divide-slate-100 max-h-[calc(100vh-280px)] overflow-y-auto">
            {filteredIssues.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center">
                <AlertTriangle className="w-10 h-10 text-slate-200 mb-3" />
                <span className="text-sm font-bold text-slate-500">No issue categories match criteria.</span>
              </div>
            ) : (
              filteredIssues.map((issue) => {
                const isSelected = selectedIssueName === issue.issue;
                const lifecycle = evolutionMap[issue.issue] || 'PERSISTENT';

                return (
                  <button
                    key={issue.issue}
                    type="button"
                    onClick={() => handleSelectIssue(issue.issue)}
                    className={`w-full text-left p-4 transition-all flex items-start justify-between gap-3 relative before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-indigo-600 before:transition-opacity ${
                      isSelected
                        ? 'bg-indigo-50/50 text-indigo-900 before:opacity-100'
                        : 'hover:bg-slate-50 text-slate-900 before:opacity-0 hover:before:opacity-100'
                    }`}
                  >
                    <div className="min-w-0 flex-1 pl-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-sm font-bold tracking-tight truncate ${isSelected ? 'text-indigo-900' : 'text-slate-900'}`}>
                          {issue.issue}
                        </span>
                      </div>
                      <div className={`text-[11px] mt-1.5 flex items-center gap-2 font-bold uppercase tracking-widest ${isSelected ? 'text-indigo-500' : 'text-slate-500'}`}>
                        <span>{issue.count.toLocaleString()} cmts</span>
                        <span className="text-slate-300">•</span>
                        <span className={isSelected ? 'text-rose-500' : 'text-rose-600'}>
                          {issue.negative_pct}% NEG
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-sm font-bold uppercase tracking-widest shadow-sm ${statusColor(lifecycle)}`}>
                        {lifecycle}
                      </span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-sm font-bold uppercase tracking-widest shadow-sm ${priorityColor(issue.priority_level)}`}>
                        {issue.priority_level} PRIORITY
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-sm font-bold font-mono bg-white text-slate-600 border border-slate-200 shadow-sm">
                        {Math.round(issue.priority_score)}/100
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: Selected Issue Evidence & Breakdown (7 cols on lg) */}
        <div className={`lg:col-span-7 space-y-6 ${selectedIssueName ? 'block' : 'hidden lg:block'}`}>
          {!detail ? (
            <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-16 text-center text-sm font-bold text-slate-500 flex flex-col items-center">
              <Layers className="w-12 h-12 text-slate-200 mb-4" />
              {detailLoading ? 'Loading issue evidence...' : 'Select an issue from the list to inspect supporting evidence.'}
            </div>
          ) : (
            <>
              {/* Selected Issue Dossier Header */}
              <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-5 relative">
                <button 
                  onClick={() => handleSelectIssue('')}
                  className="lg:hidden absolute -top-12 left-0 text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-sm"
                >
                  <ChevronLeft size={16} /> Back to Categories
                </button>

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight leading-snug mb-3 pr-4">{detail.issue}</h3>
                    
                    {/* Priority and Evidence Row */}
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                      <span className={`text-[10px] px-2 py-1 rounded-sm font-bold uppercase tracking-widest shadow-sm ${priorityColor(detail.priority_level)}`}>
                        {detail.priority_level} Priority
                      </span>
                      <span className={`text-[10px] px-2 py-1 rounded-sm font-bold uppercase tracking-widest shadow-sm ${statusColor(detail.lifecycle)}`}>
                        Life: {detail.lifecycle}
                      </span>
                      <span className={`text-[10px] px-2 py-1 rounded-sm font-bold uppercase tracking-widest shadow-sm border ${
                        detail.evidence_sufficiency === 'INSUFFICIENT' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                        detail.evidence_sufficiency === 'LIMITED' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        Evid: {detail.evidence_sufficiency}
                      </span>
                    </div>
                    
                    {/* Explanation */}
                    <div className="bg-indigo-50/50 border border-indigo-100 rounded-lg p-3">
                      <div className="flex items-center gap-1.5 mb-1 text-indigo-700">
                        <BrainCircuit size={14} strokeWidth={2.5} />
                        <span className="text-[10px] font-bold uppercase tracking-widest">AI Analysis</span>
                      </div>
                      <p className="text-sm text-slate-700 font-medium leading-relaxed">
                        {detail.priority_explanation}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={`/comments?issue=${encodeURIComponent(detail.issue)}`}
                    className="text-xs font-bold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 hover:text-indigo-900 border border-indigo-200/80 shadow-sm inline-flex items-center gap-1.5 shrink-0 px-3.5 py-2 rounded-md transition-all active:scale-95 whitespace-nowrap mt-0.5"
                  >
                    Table View <ExternalLink size={14} strokeWidth={2.5} />
                  </Link>
                </div>

                {/* Compact Breakdown Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 relative z-10">
                  {/* Draft Counts */}
                  <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1 mb-2 border-b border-slate-100 pb-1.5">
                      <Database size={12} /> Draft Impact
                    </span>
                    <div className="space-y-1.5">
                      {Object.entries(detail.version_counts).map(([v, count]) => (
                        <div key={v} className="flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-600">{v}</span>
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded-sm">{count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Top Sections */}
                  <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1 mb-2 border-b border-slate-100 pb-1.5">
                      <Layers size={12} /> Sections Hit
                    </span>
                    <div className="space-y-1.5 max-h-20 overflow-y-auto pr-1">
                      {detail.sections.slice(0, 3).map((s) => (
                        <div key={s.section} className="flex justify-between items-center text-xs truncate gap-2">
                          <span className="font-bold text-slate-600 truncate">{s.section}</span>
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded-sm">{s.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Top Stakeholders */}
                  <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-3 col-span-2 sm:col-span-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1 mb-2 border-b border-slate-100 pb-1.5">
                      <Users size={12} /> Stakeholders
                    </span>
                    <div className="space-y-1.5 max-h-20 overflow-y-auto pr-1">
                      {detail.stakeholders.slice(0, 3).map((st) => (
                        <div key={st.stakeholder} className="flex justify-between items-center text-xs truncate gap-2">
                          <span className="font-bold text-slate-600 truncate">{st.stakeholder}</span>
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded-sm">{st.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Supporting Evidence Submissions Feed */}
              <div className="bg-white border border-slate-200 shadow-sm rounded-lg overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 shrink-0">
                  <div className="flex items-center gap-2">
                    <Activity size={16} className="text-slate-500" strokeWidth={2.5} />
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Verbatim Evidence Stream
                    </h4>
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded-sm uppercase tracking-widest">
                      {evidence.total} found
                    </span>
                  </div>

                  {/* Version Filter Tabs */}
                  {Object.keys(detail.version_counts).length > 1 && (
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest">
                      <span className="text-slate-400 mr-1 hidden sm:inline">Version:</span>
                      <button
                        onClick={() => { setSelectedVersionFilter(''); setEvidencePage(1); }}
                        className={`px-2.5 py-1 rounded-sm transition-colors ${
                          !selectedVersionFilter ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        All
                      </button>
                      {Object.keys(detail.version_counts).map((v) => (
                        <button
                          key={v}
                          onClick={() => { setSelectedVersionFilter(v); setEvidencePage(1); }}
                          className={`px-2.5 py-1 rounded-sm transition-colors ${
                            selectedVersionFilter === v ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Internal Scrollable Evidence List */}
                <div className="p-5 max-h-[460px] overflow-y-auto">
                  {evidenceLoading ? (
                    <div className="py-16 flex flex-col items-center text-slate-400">
                       <svg className="animate-spin w-8 h-8 mb-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      <span className="text-sm font-bold uppercase tracking-widest">Loading Evidence...</span>
                    </div>
                  ) : evidence.items.length === 0 ? (
                    <div className="py-12 text-center flex flex-col items-center">
                      <AlertTriangle size={32} className="text-slate-200 mb-3" />
                      <span className="text-sm font-bold text-slate-500">No verbatim evidence for this filter.</span>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {evidence.items.map((comment) => (
                        <div key={comment.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                          <blockquote className="text-sm text-slate-900 font-medium leading-relaxed bg-slate-50 p-4 rounded-md border-l-4 border-indigo-400">
                            "{comment.text}"
                          </blockquote>

                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
                            <span className={`px-2 py-0.5 rounded-sm shadow-sm ${sentimentColor(comment.sentiment)}`}>
                              {comment.sentiment || 'Neutral'}
                            </span>

                            {comment.version && (
                              <span className="px-2 py-0.5 rounded-sm bg-white border border-slate-200 text-slate-600 shadow-sm">
                                {comment.version}
                              </span>
                            )}

                            {comment.stakeholder_type && (
                              <span className="px-2 py-0.5 rounded-sm bg-white border border-slate-200 text-slate-600 shadow-sm flex gap-1">
                                <span className="text-slate-400">By:</span> <span className="text-slate-800">{comment.stakeholder_type}</span>
                              </span>
                            )}

                            {comment.section && (
                              <span className="px-2 py-0.5 rounded-sm bg-white border border-slate-200 text-slate-600 shadow-sm flex gap-1 truncate max-w-[150px]">
                                <span className="text-slate-400">Sec:</span> <span className="text-slate-800 truncate">{comment.section}</span>
                              </span>
                            )}

                            <Link
                              to={`/comments?search=${encodeURIComponent(comment.text.slice(0, 30))}`}
                              className="ml-auto text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors"
                            >
                              Inspect <ExternalLink size={12} strokeWidth={2.5} />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Fixed Footer Pagination */}
                {totalEvidencePages > 1 && (
                  <div className="flex items-center justify-between p-4 border-t border-slate-100 bg-slate-50/50 text-[10px] font-bold uppercase tracking-widest shrink-0">
                    <span className="text-slate-500 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                      Page {evidencePage} / {totalEvidencePages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        disabled={evidencePage <= 1}
                        onClick={() => setEvidencePage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-md disabled:opacity-50 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-1 shadow-sm active:scale-95"
                      >
                        <ChevronLeft size={14} strokeWidth={2.5} /> Prev
                      </button>
                      <button
                        disabled={evidencePage >= totalEvidencePages}
                        onClick={() => setEvidencePage((p) => Math.min(totalEvidencePages, p + 1))}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-md disabled:opacity-50 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-1 shadow-sm active:scale-95"
                      >
                        Next <ChevronRight size={14} strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
