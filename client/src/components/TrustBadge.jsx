import React from 'react';
import { AlertTriangle, CheckCircle2, FileCheck2, ShieldAlert, ShieldCheck } from 'lucide-react';

export function TrustBadge({ trust, compact = false }) {
  if (!trust) return null;
  const approved = trust.approved !== false;
  const score = typeof trust.trustScore === 'number' ? trust.trustScore : null;
  const tier = trust.trustTier || (approved ? 'verified' : 'blocked');

  const style = !approved || tier === 'blocked'
    ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300'
    : tier === 'caution'
      ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
      : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300';

  const Icon = !approved || tier === 'blocked' ? ShieldAlert : tier === 'caution' ? AlertTriangle : ShieldCheck;
  const label = !approved || tier === 'blocked'
    ? `Blocked (${trust.blockedBy || 'guardrail'})`
    : tier === 'caution'
      ? 'Caution'
      : 'Trust Verified';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}>
      <Icon className="h-3.5 w-3.5" />
      <span>{compact ? (approved ? 'Verified' : 'Blocked') : label}</span>
      {score !== null && <span className="font-semibold">· {score}%</span>}
    </span>
  );
}

export function TrustScoreGauge({ score = 0, tier = 'verified', breakdown = {} }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const ringColor = tier === 'blocked'
    ? '#e11d48'
    : tier === 'caution'
      ? '#d97706'
      : '#0d9488';

  const metrics = [
    ['Groundedness', breakdown.groundedness ?? 0],
    ['Injection Safety', breakdown.injectionSafety ?? 100],
    ['PII Protection', breakdown.piiSafety ?? 100],
    ['Retrieval Match', breakdown.retrievalSupport ?? 0]
  ];

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
          <circle cx="48" cy="48" r={radius} fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-200 dark:text-slate-700" />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute text-center">
          <div className="text-xl font-bold text-slate-900 dark:text-slate-100">{clamped}%</div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Trust</div>
        </div>
      </div>

      <div className="grid flex-1 gap-2 sm:grid-cols-2">
        {metrics.map(([label, val]) => (
          <div key={label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">{label}</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{val}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className={`h-full rounded-full transition-all duration-500 ${val >= 70 ? 'bg-teal-500' : val >= 45 ? 'bg-amber-500' : 'bg-rose-500'}`}
                style={{ width: `${Math.max(4, Math.min(100, val))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ClaimVerificationPanel({ claimAnalysis }) {
  const claims = claimAnalysis?.claims || [];
  if (!claims.length) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        No individual claims extracted for sentence-level grounding.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Sentence-level Claim Verification</span>
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {claimAnalysis.supportedCount}/{claimAnalysis.totalClaims} supported
        </span>
      </div>
      {claims.map((claim, idx) => {
        const badgeStyle = claim.status === 'supported'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300'
          : claim.status === 'partial'
            ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300'
            : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300';

        return (
          <div key={idx} className="rounded-xl border border-slate-200/80 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="flex-1 font-medium text-slate-800 dark:text-slate-100">{claim.text}</p>
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${badgeStyle}`}>
                {claim.status === 'supported' ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                {claim.status} ({Math.round((claim.score || 0) * 100)}%)
              </span>
            </div>
            {claim.bestCitation && (
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <FileCheck2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                <span>Matched: <b>{claim.bestCitation.documentName}</b> · chunk #{claim.bestCitation.chunkIndex}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
