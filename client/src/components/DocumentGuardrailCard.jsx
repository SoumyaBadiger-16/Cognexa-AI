import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  EyeOff,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2
} from 'lucide-react';
import { statusClass } from '../utils/format.js';

const LEVELS = [
  {
    id: 'standard',
    label: 'Standard',
    hint: 'Anti-dump ON · 70% gate',
    badge: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-300',
    Icon: ShieldCheck
  },
  {
    id: 'strict',
    label: 'Strict',
    hint: 'Masked excerpts · 80% gate',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    Icon: ShieldAlert
  },
  {
    id: 'locked',
    label: 'Locked Vault',
    hint: 'AI access completely blocked',
    badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300',
    Icon: Lock
  }
];

export function DocumentGuardrailCard({
  doc,
  selected,
  onToggleSelect,
  onUpdatePolicy,
  onReprocess,
  onDelete,
  onTestGuardrail,
  isUpdating
}) {
  const [open, setOpen] = useState(false);
  const policy = doc.guardrailPolicy || {
    protectionLevel: 'standard',
    preventFullDump: true,
    maskCitations: false,
    piiMode: 'block',
    groundednessThreshold: 0.7
  };

  const levelMeta = LEVELS.find((l) => l.id === policy.protectionLevel) || LEVELS[0];
  const LevelIcon = levelMeta.Icon;

  return (
    <div className="border-b border-slate-100 px-4 py-3.5 transition-colors hover:bg-slate-50/70 dark:border-slate-800 dark:hover:bg-slate-800/40">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {onToggleSelect && (
            <input
              type="checkbox"
              checked={Boolean(selected)}
              onChange={onToggleSelect}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              title="Include in scoped Q&A / workflows"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium text-slate-900 dark:text-slate-100">{doc.originalName}</span>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${levelMeta.badge}`}>
                <LevelIcon className="h-3 w-3" />
                {levelMeta.label}
              </span>
              {policy.preventFullDump && policy.protectionLevel !== 'locked' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Shield className="h-2.5 w-2.5 text-teal-600 dark:text-teal-400" /> Anti-Dump
                </span>
              )}
              {policy.maskCitations && (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <EyeOff className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400" /> Masked Snippets
                </span>
              )}
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
              {doc.summary || doc.processingError || `${doc.fileType} file`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-2.5 py-0.5 text-xs ${statusClass(doc.status)}`}>{doc.status}</span>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={`btn px-2.5 py-1.5 text-xs ${open ? 'border-teal-500 bg-teal-50 text-teal-800 dark:border-teal-600 dark:bg-teal-950/60 dark:text-teal-200' : ''}`}
            title="Configure per-document guardrail"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Guardrail
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button type="button" className="btn p-1.5" onClick={onReprocess} title="Reprocess"><RefreshCw className="h-3.5 w-3.5" /></button>
          <button type="button" className="btn p-1.5" onClick={onDelete} title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {open && (
        <div className="mt-3 space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900/90">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                Per-Document Guardrail Policy: {doc.originalName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Control how AI retrieval and output verification protect this specific document.
              </div>
            </div>
            {onTestGuardrail && (
              <button
                type="button"
                onClick={() => onTestGuardrail(doc)}
                className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
              >
                <Sparkles className="h-3 w-3" /> Test Dump Protection
              </button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {LEVELS.map((lvl) => {
              const Icon = lvl.Icon;
              const active = policy.protectionLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={isUpdating}
                  onClick={() => onUpdatePolicy({ protectionLevel: lvl.id })}
                  className={`rounded-xl border p-2.5 text-left transition-all ${
                    active
                      ? 'border-teal-500 bg-white shadow-sm ring-2 ring-teal-500/20 dark:border-teal-500 dark:bg-slate-800'
                      : 'border-slate-200 bg-white/60 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                    <Icon className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    {lvl.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{lvl.hint}</div>
                </button>
              );
            })}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60">
              <span className="font-medium text-slate-700 dark:text-slate-200">Block Full-Doc Reveal</span>
              <input
                type="checkbox"
                checked={Boolean(policy.preventFullDump)}
                disabled={isUpdating}
                onChange={(e) => onUpdatePolicy({ preventFullDump: e.target.checked })}
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60">
              <span className="font-medium text-slate-700 dark:text-slate-200">Mask Citations</span>
              <input
                type="checkbox"
                checked={Boolean(policy.maskCitations)}
                disabled={isUpdating}
                onChange={(e) => onUpdatePolicy({ maskCitations: e.target.checked })}
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800/60">
              <span className="font-medium text-slate-700 dark:text-slate-200">PII Mode</span>
              <select
                value={policy.piiMode || 'block'}
                disabled={isUpdating}
                onChange={(e) => onUpdatePolicy({ piiMode: e.target.value })}
                className="rounded border border-slate-300 bg-transparent px-1.5 py-0.5 text-xs dark:border-slate-600"
              >
                <option value="block">Block</option>
                <option value="redact">Redact</option>
              </select>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
