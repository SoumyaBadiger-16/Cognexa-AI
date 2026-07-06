export function shortDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function statusClass(status) {
  return {
    ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    processing: 'bg-amber-50 text-amber-700 border-amber-200',
    running: 'bg-amber-50 text-amber-700 border-amber-200',
    queued: 'bg-slate-50 text-slate-700 border-slate-200'
  }[status] || 'bg-slate-50 text-slate-700 border-slate-200';
}
