export const reportPeriods = ['30 days', 'This month', 'This quarter', 'This year'] as const;
export type ReportPeriod = (typeof reportPeriods)[number];
type Lead = { created_at?: string | null; status?: string; estimated_value?: unknown };
const SAST = 2 * 60 * 60 * 1000;
const amount = (value: unknown) => { const n = Number(value || 0); return Number.isFinite(n) ? n : 0; };

// Calendar days in South Africa (UTC+02:00), not the browser's time zone.
export function buildLeadReport<T extends Lead>(all: T[], period: ReportPeriod, now = new Date()) {
  const local = new Date(now.getTime() + SAST);
  const year = local.getUTCFullYear(), month = local.getUTCMonth(), day = local.getUTCDate();
  const end = Date.UTC(year, month, day + 1) - SAST;
  const start = (period === '30 days' ? Date.UTC(year,month,day-29) :
    period === 'This month' ? Date.UTC(year,month,1) :
    period === 'This quarter' ? Date.UTC(year,Math.floor(month/3)*3,1) : Date.UTC(year,0,1)) - SAST;
  const leads = all.filter(l => {
    const time = l.created_at ? Date.parse(l.created_at) : NaN;
    return Number.isFinite(time) && time >= start && time < end;
  });
  const active = leads.filter(l => l.status !== 'won' && l.status !== 'lost');
  const sum = (rows: T[]) => rows.reduce((total,l)=>total+amount(l.estimated_value), 0);
  const from = new Date(start+SAST);
  const months: {label:string; value:number; key:string}[] = [];
  for (let mark=Date.UTC(from.getUTCFullYear(),from.getUTCMonth(),1); mark<end+SAST;) {
    const d=new Date(mark);
    const key=d.toISOString().slice(0,7);
    const value=sum(leads.filter(l=>new Date(Date.parse(l.created_at!)+SAST).toISOString().slice(0,7)===key));
    months.push({key,label:new Intl.DateTimeFormat('en-ZA',{month:'short',timeZone:'UTC'}).format(d),value});
    mark=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1);
  }
  return {leads, active, estimatedWon:sum(leads.filter(l=>l.status==='won')),estimatedPipeline:sum(active),months};
}
