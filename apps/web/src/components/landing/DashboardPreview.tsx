// A drawn preview of the dashboard for the landing page. Decorative: screen readers skip it, and the page text
// already says what the app does. Names and numbers are made up, in the style of the demo data.

const stats = [
  { label: 'Patients', value: '128' },
  { label: 'OPD', value: '86' },
  { label: 'IPD', value: '42' },
  { label: 'Staff', value: '14' },
];

const patients = [
  { name: 'Priya Sharma', type: 'OPD', status: 'Active' },
  { name: 'Rahul Das', type: 'IPD', status: 'Active' },
  { name: 'Anjali Bora', type: 'IPD', status: 'Discharged' },
];

export default function DashboardPreview() {
  return (
    <div aria-hidden="true" className="relative select-none">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-primary-200/60 via-sky-100/40 to-emerald-100/50 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10">
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="ml-3 truncate rounded-md bg-white px-3 py-1 text-xs text-slate-500 ring-1 ring-slate-200">
            Assam Hospital · Dashboard
          </span>
        </div>

        <div className="space-y-5 p-5">
          <div>
            <p className="text-sm font-semibold text-slate-900">Good morning, Dr. Smith</p>
            <p className="text-xs text-slate-500">Here's your hospital today</p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 sm:p-3">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500 sm:text-xs">{s.label}</p>
                <p className="mt-1 text-base font-bold text-slate-900 sm:text-xl">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-100 p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">Patient distribution</span>
              <span className="text-slate-400">OPD · IPD</span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span className="w-[67%] bg-primary-600" />
              <span className="w-[33%] bg-emerald-500" />
            </div>
          </div>

          <div className="rounded-xl border border-slate-100">
            <p className="border-b border-slate-100 px-4 py-2.5 text-xs font-medium text-slate-700">Recent patients</p>
            <ul className="divide-y divide-slate-100">
              {patients.map((p) => (
                <li key={p.name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <span className="font-medium text-slate-800">{p.name}</span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        p.type === 'OPD' ? 'bg-primary-50 text-primary-700' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {p.type}
                    </span>
                    <span className="hidden text-slate-500 sm:inline">{p.status}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
