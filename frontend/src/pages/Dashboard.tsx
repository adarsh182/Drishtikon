import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useConsultation } from '../context/ConsultationContext';
import { getDashboard, getLanguageStats } from '../services/api';
import type { DashboardData, LanguageStat } from '../types';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { priorityColor } from '../utils/format';
import { ArrowRight, AlertTriangle, GitCompare, MessageSquare, Globe, Users } from 'lucide-react';
import { AreaChart, Area } from '../components/charts/area-chart';
import { BarChart } from '../components/charts/bar-chart';
import { Bar } from '../components/charts/bar';
import { PieChart } from '../components/charts/pie-chart';
import { PieSlice } from '../components/charts/pie-slice';
import { Grid } from '../components/charts/grid';
import { BarXAxis } from '../components/charts/bar-x-axis';
import { ChartTooltip, TooltipContent } from '../components/charts/tooltip';
import AnimatedNumber from '../components/AnimatedNumber';

const COLORS = {
  Positive: '#10b981', // emerald-500
  Negative: '#f43f5e', // rose-500
  Neutral: '#94a3b8',  // slate-400
};

export default function Dashboard() {
  const { selectedConsultationId, loading: contextLoading } = useConsultation();
  const [data, setData] = useState<DashboardData | null>(null);
  const [languageStats, setLanguageStats] = useState<LanguageStat[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [hoveredPieIndex, setHoveredPieIndex] = useState<number | null>(null);
  const [loadingText, setLoadingText] = useState<string>('Connecting to PolicyLens analysis server...');

  const fetchDashboard = useCallback(() => {
    if (!selectedConsultationId) return;
    setLoading(true);
    setError(null);
    setLoadingText('Connecting to PolicyLens analysis server...');

    const slowLoadTimer = setTimeout(() => {
      setLoadingText('The analysis server is starting. This may take a few moments.');
    }, 2500);

    Promise.all([
      getDashboard(selectedConsultationId),
      getLanguageStats(selectedConsultationId).catch(() => []),
    ])
      .then(([dash, langs]) => {
        clearTimeout(slowLoadTimer);
        setData(dash);
        setLanguageStats(langs);
        setLoading(false);
      })
      .catch((err) => {
        clearTimeout(slowLoadTimer);
        setError(err.friendlyMessage || err?.response?.data?.detail || 'Unable to load dashboard data.');
        setLoading(false);
      });
  }, [selectedConsultationId]);

  useEffect(() => {
    if (contextLoading) return;
    if (!selectedConsultationId) {
      setLoading(false);
      return;
    }
    fetchDashboard();
  }, [selectedConsultationId, contextLoading, fetchDashboard]);

  if (contextLoading || loading) return <LoadingState message={loadingText} />;
  if (error) return <ErrorState message={error} onRetry={fetchDashboard} />;
  if (!selectedConsultationId || !data) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-8 text-center max-w-md mx-auto mt-12 shadow-sm animate-in fade-in zoom-in-95">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">No Consultation Selected</h2>
        <p className="text-sm font-medium text-slate-500 mt-1 mb-5">
          Please select or upload a consultation dataset to view analysis.
        </p>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-4 py-2 rounded-md transition-colors shadow-sm"
        >
          Upload Consultation CSV <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  const pieData = [
    { label: 'Positive', value: data.kpis.positive, color: COLORS.Positive },
    { label: 'Neutral', value: data.kpis.neutral, color: COLORS.Neutral },
    { label: 'Negative', value: data.kpis.negative, color: COLORS.Negative },
  ];
  const sentimentChartData = data.sentiment_by_version.map((entry, index) => ({
    ...entry,
    date: new Date(index * 86_400_000),
  }));

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in slide-in-from-bottom-2 fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4 bg-transparent">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {data.consultation.title}
          </h2>
          <p className="text-sm font-medium text-slate-500 mt-1">
            {data.consultation.description || 'Stakeholder feedback summary and policy review analysis'}
          </p>
        </div>
        <div className="text-xs font-bold text-slate-600 flex items-center gap-2 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-sm">
          <span className="uppercase tracking-wider text-slate-400">Status</span>
          <span className="text-slate-900 capitalize flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {data.consultation.status}
          </span>
        </div>
      </div>

      {/* Compact Responsive Animated KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-4 flex flex-col justify-between group hover:border-indigo-300 transition-colors">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <Users size={12} className="text-indigo-500" /> Total Feedback
            </span>
            <p className="text-3xl font-black text-slate-900 mt-1.5 tracking-tight">
              <AnimatedNumber value={data.kpis.total} />
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400 mt-2">Submissions</span>
        </div>

        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-4 flex flex-col justify-between group hover:border-emerald-300 transition-colors">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Positive Support
            </span>
            <p className="text-3xl font-black text-emerald-600 mt-1.5 tracking-tight">
              <AnimatedNumber value={data.kpis.positive_pct} decimals={1} suffix="%" />
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400 mt-2">
            <AnimatedNumber value={data.kpis.positive} /> comments
          </span>
        </div>

        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-4 flex flex-col justify-between group hover:border-slate-400 transition-colors">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> Neutral Inquiries
            </span>
            <p className="text-3xl font-black text-slate-700 mt-1.5 tracking-tight">
              <AnimatedNumber value={data.kpis.neutral_pct} decimals={1} suffix="%" />
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400 mt-2">
            <AnimatedNumber value={data.kpis.neutral} /> comments
          </span>
        </div>

        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-4 flex flex-col justify-between group hover:border-rose-300 transition-colors">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Negative Concern
            </span>
            <p className="text-3xl font-black text-rose-600 mt-1.5 tracking-tight">
              <AnimatedNumber value={data.kpis.negative_pct} decimals={1} suffix="%" />
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400 mt-2">
            <AnimatedNumber value={data.kpis.negative} /> comments
          </span>
        </div>

        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-4 flex flex-col justify-between group hover:border-indigo-300 transition-colors col-span-2 lg:col-span-1">
          <div>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
              <GitCompare size={12} className="text-indigo-500" /> Drafts Evaluated
            </span>
            <p className="text-3xl font-black text-slate-900 mt-1.5 tracking-tight">
              <AnimatedNumber value={data.versions.length} />
            </p>
          </div>
          <span className="text-xs font-bold text-slate-400 mt-2 font-mono">
            {data.versions.map((v) => v.version_number).join(' → ')}
          </span>
        </div>
      </div>

      {/* Row 1: Sentiment Overview & Sentiment Trajectory */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Sentiment Distribution Donut */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 border-b border-slate-100 pb-3 gap-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Sentiment Distribution
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm" /> Pos {data.kpis.positive_pct}%
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shadow-sm" /> Neu {data.kpis.neutral_pct}%
              </span>
              <span className="flex items-center gap-1.5 text-rose-700">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm" /> Neg {data.kpis.negative_pct}%
              </span>
            </div>
          </div>
          <div className="h-[240px] w-full overflow-hidden flex items-center justify-center relative">
            <PieChart data={pieData} size={210} innerRadius={60} padAngle={0.04} cornerRadius={3} hoveredIndex={hoveredPieIndex} onHoverChange={setHoveredPieIndex}>
              {pieData.map((entry, index) => (
                <PieSlice key={entry.label} index={index} color={entry.color} hoverEffect="grow" />
              ))}
            </PieChart>
            {hoveredPieIndex !== null && pieData[hoveredPieIndex] && (
              <div className="pointer-events-none absolute right-2 top-2 rounded-md border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg">
                <strong className="block text-slate-900">{pieData[hoveredPieIndex].label}</strong>
                <span className="text-slate-500">{pieData[hoveredPieIndex].value.toLocaleString()} comments</span>
              </div>
            )}
          </div>
        </div>

        {/* Sentiment Trajectory Across Drafts */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Sentiment Trajectory
                </h3>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Across draft versions ({data.sentiment_by_version.map(v => v.version).join(' → ')})
                </p>
              </div>
              <Link to="/evolution" className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                Evolution <ArrowRight size={14} />
              </Link>
            </div>
            <div className="h-[210px] w-full min-w-0 overflow-hidden">
              <AreaChart className="h-full !aspect-auto" data={sentimentChartData} animationDuration={1100} aspectRatio="2.2 / 1" margin={{ top: 20, right: 28, bottom: 20, left: 28 }}>
                <Grid horizontal numTicksRows={5} />
                <Area dataKey="positive_pct" stroke={COLORS.Positive} fill={COLORS.Positive} fillOpacity={0.14} strokeWidth={3} showMarkers fadeEdges={false} />
                <Area dataKey="neutral_pct" stroke={COLORS.Neutral} fill="transparent" fillOpacity={0} strokeWidth={2} fadeEdges={false} />
                <Area dataKey="negative_pct" stroke={COLORS.Negative} fill={COLORS.Negative} fillOpacity={0.12} strokeWidth={3} showMarkers fadeEdges={false} />
                <ChartTooltip showDatePill={false} content={({ point }) => (
                  <TooltipContent
                    title={`Draft Version: ${point.version || 'Version'}`}
                    rows={[
                      { label: 'Positive', value: `${point.positive_pct}%`, color: COLORS.Positive },
                      { label: 'Neutral', value: `${point.neutral_pct}%`, color: COLORS.Neutral },
                      { label: 'Negative', value: `${point.negative_pct}%`, color: COLORS.Negative },
                    ]}
                  />
                )} />
              </AreaChart>
            </div>
          </div>

          {/* Clean Draft Version Axis Labels */}
          <div className="mt-1 pt-2 border-t border-slate-100 flex items-center justify-between px-7 text-xs font-mono font-bold text-slate-700">
            {data.sentiment_by_version.map((v) => (
              <span key={v.version} className="bg-slate-100/90 text-slate-800 px-3 py-1 rounded-md border border-slate-200 shadow-2xs">
                {v.version}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Key Policy Concerns & Feedback Distribution by Section */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Key Policy Concerns Requiring Review */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg flex flex-col justify-between overflow-hidden">
          <div>
            <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangle size={18} strokeWidth={2.5} />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Critical Concerns
                </h3>
              </div>
              <Link to="/issues" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                All Issues ({data.top_issues.length}) &rarr;
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {data.top_issues.length === 0 ? (
                <p className="text-xs font-medium text-slate-500 py-10 text-center">No specific issues detected</p>
              ) : (
                data.top_issues.slice(0, 5).map((issue) => (
                  <Link
                    key={issue.issue}
                    to={`/issues?issue=${encodeURIComponent(issue.issue)}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between py-3 px-5 hover:bg-slate-50 transition-colors group gap-3 relative before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-indigo-600 before:opacity-0 hover:before:opacity-100 before:transition-opacity"
                  >
                    <div className="pr-4 flex-1">
                      <span className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 block mb-1">
                        {issue.issue}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 flex flex-wrap items-center gap-2 uppercase tracking-wide">
                        <span>{issue.count} comments</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-rose-600">{issue.negative_pct}% negative</span>
                        <span className="text-slate-300">•</span>
                        <span className={`px-1.5 py-0.5 rounded-sm border ${
                          issue.evidence_sufficiency === 'INSUFFICIENT' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                          issue.evidence_sufficiency === 'LIMITED' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {issue.evidence_sufficiency}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="flex flex-col items-end">
                        <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-sm font-bold ${priorityColor(issue.priority_level)}`}>
                          {issue.priority_level}
                        </span>
                        <span className="text-[11px] text-slate-400 font-bold mt-1 font-mono">
                          {Math.round(issue.priority_score)} / 100
                        </span>
                      </div>
                      <ArrowRight size={16} className="text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all hidden sm:block" />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="p-4 border-t border-slate-100 bg-slate-50/50 text-right">
            <Link
              to="/issues"
              className="text-xs font-bold text-slate-700 hover:text-indigo-700 inline-flex items-center gap-1.5 transition-colors"
            >
              Open Master-Detail Inspector <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Feedback by Policy Section */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 border-b border-slate-100 pb-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Feedback Distribution by Section
            </h3>
            <div className="flex items-center gap-3 text-[10px] font-bold">
              <span className="flex items-center gap-1 text-emerald-600"><span className="w-2 h-2 rounded-full bg-emerald-500"/> Positive</span>
              <span className="flex items-center gap-1 text-slate-500"><span className="w-2 h-2 rounded-full bg-slate-400"/> Neutral</span>
              <span className="flex items-center gap-1 text-rose-600"><span className="w-2 h-2 rounded-full bg-rose-500"/> Negative</span>
            </div>
          </div>
          <div className="h-[260px] w-full min-w-0 overflow-hidden">
            <BarChart className="h-full !aspect-auto overflow-hidden" data={data.sections.slice(0, 6)} xDataKey="section" aspectRatio="1.9 / 1" margin={{ top: 20, right: 20, bottom: 40, left: 20 }} stacked>
              <Grid horizontal numTicksRows={5} />
              <BarXAxis maxLabels={6} />
              <Bar dataKey="positive_pct" fill={COLORS.Positive} stackGap={1} />
              <Bar dataKey="neutral_pct" fill={COLORS.Neutral} stackGap={1} />
              <Bar dataKey="negative_pct" fill={COLORS.Negative} stackGap={1} />
              <ChartTooltip showDatePill={false} rows={(point) => [
                { label: 'Positive', value: `${point.positive_pct}%`, color: COLORS.Positive },
                { label: 'Neutral', value: `${point.neutral_pct}%`, color: COLORS.Neutral },
                { label: 'Negative', value: `${point.negative_pct}%`, color: COLORS.Negative },
              ]} />
            </BarChart>
          </div>
        </div>
      </div>

      {/* Row 4: Multilingual Submissions & Stakeholder Dissent */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Multilingual Breakdown from Real DB */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg flex flex-col justify-between overflow-hidden">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-600">
              <Globe size={18} strokeWidth={2.5} />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Multilingual Impact ({languageStats.length})
              </h3>
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Database Sync</span>
          </div>

          {languageStats.length === 0 ? (
            <p className="text-xs font-medium text-slate-500 py-10 text-center">No multilingual data available.</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
              {languageStats.map((l) => (
                <div key={l.code} className="p-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center justify-between font-bold mb-2">
                    <span className="text-sm text-slate-900 tracking-tight">{l.language}</span>
                    <span className="text-slate-500 font-mono text-xs">{l.count} <span className="font-sans font-medium text-[11px] text-slate-400">({l.percentage}%)</span></span>
                  </div>
                  {/* Visual Bar of Sentiment */}
                  <div className="w-full bg-slate-100 h-2 rounded-sm overflow-hidden flex shadow-inner">
                    <div style={{ width: `${l.positive_pct}%` }} className="bg-emerald-500 h-full" title={`Positive: ${l.positive_pct}%`} />
                    <div style={{ width: `${l.neutral_pct}%` }} className="bg-slate-400 h-full" title={`Neutral: ${l.neutral_pct}%`} />
                    <div style={{ width: `${l.negative_pct}%` }} className="bg-rose-500 h-full" title={`Negative: ${l.negative_pct}%`} />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-2">
                    <span className="text-emerald-600">Pos {l.positive_pct}%</span>
                    <span className="text-slate-500">Neu {l.neutral_pct}%</span>
                    <span className="text-rose-600">Neg {l.negative_pct}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Negative Sentiment by Stakeholder Group */}
        <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Opposition by Stakeholder
            </h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Negative Concern %</span>
          </div>
          <div className="h-[260px] w-full min-w-0 overflow-hidden">
            <BarChart className="h-full !aspect-auto overflow-hidden" data={data.stakeholders.slice(0, 6)} xDataKey="stakeholder" aspectRatio="1.9 / 1" margin={{ top: 20, right: 20, bottom: 40, left: 20 }}>
              <Grid horizontal numTicksRows={5} />
              <BarXAxis maxLabels={6} />
              <Bar dataKey="negative_pct" fill={COLORS.Negative} />
              <ChartTooltip showDatePill={false} rows={(point) => [
                { label: 'Negative concern', value: `${point.negative_pct}%`, color: COLORS.Negative },
              ]} />
            </BarChart>
          </div>
        </div>
      </div>

      {/* Row 5: Deliberation & Review Tools (3 Column Full-Width Action Center) */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-lg p-5">
        <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Deliberation & Policy Analysis Tools
          </h3>
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Dataset #{data.consultation.id}</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <Link
            to="/evolution"
            className="flex flex-col justify-between p-4 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group hover:shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <GitCompare size={20} strokeWidth={2.5} />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 block">
                  Policy Evolution Matrix
                </span>
                <p className="text-xs font-medium text-slate-500 mt-1 leading-relaxed">
                  Track whether draft revisions resolved stakeholder objections across versions.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-indigo-600 mt-4">
              <span>View Trajectory</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            to="/issues"
            className="flex flex-col justify-between p-4 rounded-lg border border-slate-200 hover:border-rose-400 hover:bg-rose-50/30 transition-all group hover:shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-md bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                <AlertTriangle size={20} strokeWidth={2.5} />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-900 group-hover:text-rose-700 block">
                  Issues & Evidence
                </span>
                <p className="text-xs font-medium text-slate-500 mt-1 leading-relaxed">
                  Inspect verbatim submissions categorised by topic and priority score.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-rose-600 mt-4">
              <span>Inspect Evidence</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            to="/comments"
            className="flex flex-col justify-between p-4 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition-all group hover:shadow-sm"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0 group-hover:bg-slate-800 group-hover:text-white transition-colors">
                <MessageSquare size={20} strokeWidth={2.5} />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-900 group-hover:text-slate-800 block">
                  Search & Filter
                </span>
                <p className="text-xs font-medium text-slate-500 mt-1 leading-relaxed">
                  Full-text search with highlighting, multilingual filters, and slide-over.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-slate-700 mt-4">
              <span>Browse Comments</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
