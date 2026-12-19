import './DistributorPage.css';

const SECTIONS = [
  {
    title: 'Active Releases',
    value: '0',
    detail: 'Manage movie titles, release windows, and regional distribution rights.'
  },
  {
    title: 'Partner Circuits',
    value: '0',
    detail: 'Coordinate screen allocations and print delivery with theatre admins.'
  },
  {
    title: 'Scheduled Shows',
    value: '0',
    detail: 'Monitor regional programming and box-office rollout status.'
  }
];

export default function DistributorPage() {
  return (
    <div className="space-y-6">
      <section className="zead-dist-hero rounded-2xl p-7 sm:p-9">
        <span className="inline-flex rounded-full border border-zead-gold/45 bg-zead-gold/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-zead-gold">
          Distributor Portal
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-zead-text sm:text-3xl">
          Distributor Workspace
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zead-muted">
          Oversee film distribution schedules, territorial rights, and theatre circuit allocations.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {SECTIONS.map((item) => (
          <div key={item.title} className="zead-dist-card rounded-xl p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-zead-gold">
              {item.title}
            </div>
            <div className="mt-2 text-2xl font-bold text-zead-text">{item.value}</div>
            <p className="mt-2 text-xs leading-relaxed text-zead-muted">{item.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
