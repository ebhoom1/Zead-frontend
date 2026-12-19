import './AboutPage.css';

const THEME_TOKENS = [
  { name: 'Midnight Obsidian', hex: '#0B0C12', role: 'App & PWA background', swatchClass: 'bg-zead-bg border border-zead-ring' },
  { name: 'Deep Surface', hex: '#121521', role: 'Cards & panels', swatchClass: 'bg-zead-surface border border-zead-ring' },
  { name: 'Cobalt Blue', hex: '#3B6CF5', role: 'Primary brand & CTAs', swatchClass: 'bg-zead-blue' },
  { name: 'Champagne Gold', hex: '#CBB279', role: 'Horizon accents & borders', swatchClass: 'bg-zead-gold' }
];

export default function AboutPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zead-text sm:text-3xl">
          ZEAD Design & Architecture
        </h1>
        <p className="mt-2 text-sm text-zead-muted sm:text-base">
          Standard Tailwind CSS utilities paired with component-specific stylesheets for advanced styling.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {THEME_TOKENS.map((token) => (
          <div key={token.name} className="zead-swatch-card rounded-xl p-4">
            <div className={`mb-3 h-12 w-full rounded-lg ${token.swatchClass}`} />
            <div className="font-semibold text-zead-text">{token.name}</div>
            <div className="text-xs font-mono text-zead-gold">{token.hex}</div>
            <div className="mt-1 text-xs text-zead-muted">{token.role}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
