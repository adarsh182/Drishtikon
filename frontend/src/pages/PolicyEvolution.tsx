import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getComparison } from '../services/api';
import type { ComparisonData } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { statusColor } from '../utils/format';
import {
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Minus,
  CheckCircle2,
  AlertCircle,
  Activity,
  Layers,
  Filter,
} from 'lucide-react';
import { AreaChart, Area } from '../components/charts/area-chart';
import { BarChart } from '../components/charts/bar-chart';
import { Bar } from '../components/charts/bar';
import { Grid } from '../components/charts/grid';
import { BarXAxis } from '../components/charts/bar-x-axis';
import { ChartTooltip, TooltipContent } from '../components/charts/tooltip';

const COLORS = {
  Positive: '#10b981', // emerald-500
  Negative: '#f43f5e', // rose-500
  Neutral: '#94a3b8',  // slate-400
};

const VERSION_BAR_COLORS = ['#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e'];

function getEvolutionExplanation(
  status: string,
  changePct: number,
  versionNegativePct: Record<string, number>,
  versions: string[]
): string {
  if (!versions || versions.length === 0) return 'Stakeholder concern tracked across drafts.';
  const firstV = versions[0];
  const lastV = versions[versions.length - 1];
  const firstNeg = versionNegativePct[firstV] ?? 0;
  const lastNeg = versionNegativePct[lastV] ?? 0;

  if (status === 'IMPROVED') {
    return `Negative concern decreased from ${firstNeg}% (${firstV}) down to ${lastNeg}% (${lastV}) — ${Math.abs(changePct)}% net reduction.`;
  }
  if (status === 'EMERGING') {
    return `New or escalating concern in later drafts (${lastNeg}% negative in ${lastV}).`;
  }
  if (status === 'WORSENED') {
    return `Negative concern increased from ${firstNeg}% (${firstV}) up to ${lastNeg}% (${lastV}) — +${changePct}% escalation.`;
  }
  if (changePct === 0) {
    return `Feedback volume and sentiment remained steady across all ${versions.length} draft versions.`;
  }
  return `Concern persisted at a steady level across draft iterations (${lastNeg}% negative in ${lastV}).`;
}

export default function PolicyEvolution() {
  const { selectedConsultationId, selectedConsultation, loading: contextLoading } = useConsultation();
  const [data, setData] = useState<ComparisonData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [loadingText, setLoadingText] = useState<string>('Connecting to PolicyLens analysis server...');

  const fetchEvolutionData = useCallback(() => {
    if (!selectedConsultationId) return;
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to PolicyLens analysis server...');

    const slowLoadTimer = setTimeout(() => {
      setLoadingText('The analysis server is starting. This may take a few moments.');
    }, 2500);

    getComparison(selectedConsultationId)
      .then((cmp) => {
        clearTimeout(slowLoadTimer);
        setData(cmp);
        setLoading(false);
      })
      .catch((err) => {
        clearTimeout(slowLoadTimer);
        setError(err.friendlyMessage || err?.response?.data?.detail || 'Unable to load evolution data.');
        setLoading(false);
      });
  }, [selectedConsultationId]);

  useEffect(() => {
    if (!selectedConsultationId) {
      if (!contextLoading) setLoading(false);
      return;
    }
    fetchEvolutionData();
  }, [selectedConsultationId, contextLoading, fetchEvolutionData]);

  if (contextLoading || loading) return <LoadingState message={loadingText} />;
  if (error) return <ErrorState message={error} onRetry={fetchEvolutionData} />;
  if (!selectedConsultationId || !data) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-10 text-center max-w-md mx-auto mt-16 shadow-sm animate-in fade-in zoom-in-95">
        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
          <Layers className="text-slate-400" size={32} />
        </div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">No Consultation Selected</h2>
        <p className="text-sm font-medium text-slate-500 mt-2 mb-6 leading-relaxed">
          Please select or upload a consultation to view policy evolution analysis.
        </p>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          Upload Consultation CSV <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  const versions = data.sentiment_by_version.map((v) => v.version);
  const availableSections = data.sections || Object.keys(data.sentiment_by_version_and_section || {});

  const activeTrajectory = (selectedSection === 'ALL' || !data.sentiment_by_version_and_section?.[selectedSection])
    ? data.sentiment_by_version
    : data.sentiment_by_version_and_section[selectedSection];

  const filteredIssues =
    filterStatus === 'ALL'
      ? data.issue_evolution
      : data.issue_evolution.filter((i) => i.status === filterStatus);

  const issueChartData = data.issue_evolution.slice(0, 6).map((item) => {
    const entry: Record<string, any> = { issue: item.issue };
    for (const v of versions) {
      entry[v] = item.version_counts[v] || 0;
    }
    return entry;
  });

  const sentimentChartData = activeTrajectory.map((entry, index) => ({
    ...entry,
    date: new Date(index * 86_400_000),
  }));

  const countByStatus = {
    IMPROVED: data.issue_evolution.filter((i) => i.status === 'IMPROVED').length,
    PERSISTENT: data.issue_evolution.filter((i) => i.status === 'PERSISTENT').length,
    EMERGING: data.issue_evolution.filter((i) => i.status === 'EMERGING').length,
    WORSENED: data.issue_evolution.filter((i) => i.status === 'WORSENED').length,
  };

  const firstVersion = activeTrajectory[0];
  const latestVersion = activeTrajectory[activeTrajectory.length - 1];
  const negativeDropPct =
    firstVersion && latestVersion
      ? Math.round(firstVersion.negative_pct - latestVersion.negative_pct)
      : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-2 sm:px-4 animate-in slide-in-from-bottom-2 fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-slate-200 bg-transparent">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Policy Evolution</h2>
            <span className="px-2 py-1 text-xs font-bold text-indigo-700 bg-indigo-50 rounded border border-indigo-200/50 font-mono tracking-wider">
              {versions.join(' → ')}
            </span>
          </div>
          <p className="text-sm font-medium text-slate-500 mt-2 max-w-2xl leading-relaxed">
            Comparative analysis of stakeholder concerns across successive policy drafts for{' '}
            <strong className="font-bold text-slate-800">{selectedConsultation?.title || `Consultation #${selectedConsultationId}`}</strong>
          </p>
        </div>

        {/* Status Counts Summary */}
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold shadow-sm">
            {countByStatus.IMPROVED} Improved
          </span>
          <span className="px-2.5 py-1.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-bold shadow-sm">
            {countByStatus.PERSISTENT} Persistent
          </span>
          <span className="px-2.5 py-1.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-bold shadow-sm">
            {countByStatus.EMERGING} Emerging
          </span>
          <span className="px-2.5 py-1.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold shadow-sm">
            {countByStatus.WORSENED} Worsened
          </span>
        </div>
      </div>

      {/* Trajectory Insights Overview Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start gap-4 shadow-sm hover:border-emerald-300 transition-colors">
          <div className="w-10 h-10 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 size={20} strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
              {selectedSection === 'ALL' ? 'Overall Concern Trajectory' : `${selectedSection} Concern Trajectory`}
            </div>
            <div className="text-lg font-black text-slate-900 tracking-tight leading-tight mb-1.5">
              {negativeDropPct >= 0 ? `${negativeDropPct}% Reduction in Negative Concern` : `${Math.abs(negativeDropPct)}% Increase in Negative Concern`}
            </div>
            <div className="text-xs text-slate-500 font-mono font-bold">
              {firstVersion?.version} <span className="text-slate-400 font-sans font-medium">({firstVersion?.negative_pct}% neg)</span> → {latestVersion?.version} <span className="text-slate-400 font-sans font-medium">({latestVersion?.negative_pct}% neg)</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start gap-4 shadow-sm hover:border-indigo-300 transition-colors">
          <div className="w-10 h-10 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
            <Activity size={20} strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Draft Iterations</div>
            <div className="text-lg font-black text-slate-900 tracking-tight leading-tight mb-1.5">{versions.length} Sequential Drafts Evaluated</div>
            <div className="text-xs text-slate-500 font-mono font-bold flex flex-wrap gap-1 items-center">
              {versions.map((v, i) => (
                <span key={v} className="flex items-center">
                  <span className="bg-slate-100 px-1.5 rounded">{v}</span>
                  {i < versions.length - 1 && <ArrowRight size={10} className="mx-1 text-slate-300" />}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start gap-4 shadow-sm hover:border-amber-300 transition-colors">
          <div className="w-10 h-10 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <AlertCircle size={20} strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Resolution Status</div>
            <div className="text-lg font-black text-slate-900 tracking-tight leading-tight mb-1.5">
              {countByStatus.IMPROVED} Resolved · <span className="text-amber-600">{countByStatus.PERSISTENT + countByStatus.EMERGING + countByStatus.WORSENED} Pending</span>
            </div>
            <div className="text-xs text-slate-500 font-medium">Derived from multi-version sentiment progression</div>
          </div>
        </div>
      </div>

      {/* Visual Analytics Graphs */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Overall / Section Sentiment Trajectory Area Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                {selectedSection === 'ALL' ? 'Overall Sentiment Trajectory' : `${selectedSection} · Sentiment Trajectory`}
              </h3>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                {selectedSection === 'ALL' ? 'Sentiment shift across successive policy drafts' : `Progression across drafts specifically for ${selectedSection}`}
              </p>
            </div>

            {/* Section Filter Dropdown */}
            {availableSections.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 self-start sm:self-auto shadow-2xs">
                <Filter size={12} className="text-indigo-600" />
                <label htmlFor="section-select" className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Section:
                </label>
                <select
                  id="section-select"
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer pr-1"
                >
                  <option value="ALL">All Sections (Overall)</option>
                  {availableSections.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="h-[230px] w-full min-w-0 overflow-hidden">
            <AreaChart className="h-full !aspect-auto" data={sentimentChartData} animationDuration={1100} aspectRatio="2.2 / 1" margin={{ top: 20, right: 28, bottom: 20, left: 28 }}>
              <Grid horizontal numTicksRows={5} />
              <Area dataKey="positive_pct" stroke={COLORS.Positive} fill={COLORS.Positive} fillOpacity={0.14} strokeWidth={3} showMarkers fadeEdges={false} />
              <Area dataKey="neutral_pct" stroke={COLORS.Neutral} fill="transparent" fillOpacity={0} strokeWidth={2} fadeEdges={false} />
              <Area dataKey="negative_pct" stroke={COLORS.Negative} fill={COLORS.Negative} fillOpacity={0.12} strokeWidth={3} showMarkers fadeEdges={false} />
              <ChartTooltip showDatePill={false} content={({ point }) => (
                <TooltipContent
                  title={`Draft ${point.version || 'Version'}${selectedSection !== 'ALL' ? ` · ${selectedSection}` : ''}`}
                  rows={[
                    { label: 'Positive', value: `${point.positive_pct}%`, color: COLORS.Positive },
                    { label: 'Neutral', value: `${point.neutral_pct}%`, color: COLORS.Neutral },
                    { label: 'Negative', value: `${point.negative_pct}%`, color: COLORS.Negative },
                  ]}
                />
              )} />
            </AreaChart>
          </div>

          {/* Draft Versions Milestone Track */}
          <div className="mt-3 pt-3 border-t border-slate-100">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
              Draft Versions Trajectory {selectedSection !== 'ALL' && <span className="text-indigo-600">({selectedSection})</span>}
            </div>
            <div className="grid grid-flow-col auto-cols-fr gap-2 items-center">
              {activeTrajectory.map((v) => (
                <div
                  key={v.version}
                  className="flex flex-col p-2 rounded-md bg-slate-50/80 border border-slate-200/80 text-center hover:bg-indigo-50/40 hover:border-indigo-200 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1 mb-1">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                      {v.version}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[10px] font-bold">
                    <span className="text-emerald-700">+{v.positive_pct}%</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-rose-700">-{v.negative_pct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Issue Feedback Volume Comparison Bar Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Feedback Volume Comparison
              </h3>
            </div>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 uppercase tracking-widest">
              Top 6 Issues
            </span>
          </div>
          <div className="h-[260px] w-full min-w-0 overflow-hidden">
            <BarChart className="h-full !aspect-auto overflow-hidden" data={issueChartData} xDataKey="issue" aspectRatio="1.9 / 1" margin={{ top: 20, right: 20, bottom: 40, left: 20 }}>
              <Grid horizontal numTicksRows={5} />
              <BarXAxis maxLabels={6} />
              {versions.map((version, index) => (
                <Bar key={version} dataKey={version} fill={VERSION_BAR_COLORS[index % VERSION_BAR_COLORS.length]} />
              ))}
              <ChartTooltip showDatePill={false} rows={(point) => versions.map((version, index) => ({
                label: version,
                value: String(point[version] ?? 0),
                color: VERSION_BAR_COLORS[index % VERSION_BAR_COLORS.length],
              }))} />
            </BarChart>
          </div>
        </div>
      </div>

      {/* Main Issue Evolution Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Issue Evolution Matrix
            </h3>
            <p className="text-[11px] font-bold text-slate-500 mt-0.5 tracking-widest uppercase">
              Tracking concern volume and sentiment shifts
            </p>
          </div>

          {/* Filter tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md border border-slate-200 flex-wrap">
            {['ALL', 'IMPROVED', 'PERSISTENT', 'EMERGING', 'WORSENED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1 rounded transition-colors text-[10px] font-bold uppercase tracking-wider ${
                  filterStatus === st
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[900px] table-fixed">
            <colgroup>
              <col style={{ width: '25%' }} />
              {versions.map((_, i) => (
                <col key={i} style={{ width: `${30 / versions.length}%` }} />
              ))}
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '10%' }} />
            </colgroup>
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-5 text-left">Issue / Context</th>
                {versions.map((v) => (
                  <th key={v} className="py-3 px-3 text-center">
                    {v}
                  </th>
                ))}
                <th className="py-3 px-4 text-center">Negative % Shift</th>
                <th className="py-3 px-4 text-center">Net Trend</th>
                <th className="py-3 px-4 text-center">Lifecycle</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredIssues.length === 0 ? (
                <tr>
                  <td colSpan={6 + versions.length} className="text-center py-12">
                    <div className="inline-flex flex-col items-center justify-center text-slate-400">
                      <Layers className="w-10 h-10 mb-2 text-slate-200" />
                      <p className="font-bold text-xs text-slate-500">No issues match the selected filter.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredIssues.map((item) => {
                  const negTrajectory = versions
                    .map((v) => `${item.version_negative_pct[v] ?? 0}%`)
                    .join(' → ');

                  return (
                    <tr key={item.issue} className="group hover:bg-slate-50 transition-colors">
                      <td className="py-4 px-5 align-top">
                        <Link
                          to={`/issues?issue=${encodeURIComponent(item.issue)}`}
                          className="font-bold text-slate-900 group-hover:text-indigo-700 block transition-colors tracking-tight text-[13px]"
                        >
                          {item.issue}
                        </Link>
                        <span className="text-[11px] text-slate-500 font-medium block mt-1 leading-relaxed pr-4">
                          {getEvolutionExplanation(item.status, item.change_pct, item.version_negative_pct, versions)}
                        </span>
                      </td>

                      {versions.map((v) => {
                        const count = item.version_counts[v] || 0;
                        return (
                          <td key={v} className="py-4 px-3 text-center font-bold text-slate-800 align-top">
                            {count > 0 ? (
                              <Link
                                to={`/issues?issue=${encodeURIComponent(item.issue)}&version=${v}`}
                                className="inline-flex items-center justify-center min-w-[32px] px-2 py-1 rounded bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-700 hover:ring-1 hover:ring-indigo-300 transition-all text-xs"
                                title={`Inspect ${count} comments in ${v}`}
                              >
                                {count}
                              </Link>
                            ) : (
                              <span className="inline-flex items-center justify-center w-8 h-8 text-slate-300 font-medium text-xs">0</span>
                            )}
                          </td>
                        );
                      })}

                      <td className="py-4 px-4 text-center font-mono text-[10px] font-bold text-slate-500 align-top pt-5">
                        {negTrajectory}
                      </td>

                      <td className="py-4 px-4 text-center align-top pt-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-widest ${
                            item.change_pct < 0
                              ? 'text-emerald-700 bg-emerald-50'
                              : item.change_pct > 0
                              ? 'text-rose-700 bg-rose-50'
                              : 'text-slate-600 bg-slate-100'
                          }`}
                        >
                          {item.change_pct < 0 ? (
                            <TrendingDown size={12} strokeWidth={2.5} />
                          ) : item.change_pct > 0 ? (
                            <TrendingUp size={12} strokeWidth={2.5} />
                          ) : (
                            <Minus size={12} strokeWidth={2.5} />
                          )}
                          {item.change_pct > 0 ? `+${item.change_pct}%` : `${item.change_pct}%`}
                        </span>
                      </td>

                      <td className="py-4 px-4 text-center align-top pt-5 whitespace-nowrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-widest ${statusColor(item.status)}`}>
                          {item.status}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-right align-top pt-5 whitespace-nowrap">
                        <Link
                          to={`/issues?issue=${encodeURIComponent(item.issue)}`}
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 transition-colors"
                        >
                          Inspect <ArrowRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
