import { ArrowUp, ExternalLink, Info } from 'lucide-react';
import BrandMark from '../BrandMark';

const REPO_URL = 'https://github.com/ikbal-hussain/medi-cloud';

interface SiteFooterProps {
  onLogin: () => void;
  onRegister: () => void;
}

const linkClass =
  'rounded text-sm text-slate-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

function Column({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <nav aria-labelledby={id}>
      <h2 id={id} className="text-sm font-semibold text-white">
        {title}
      </h2>
      <ul className="mt-4 space-y-3">{children}</ul>
    </nav>
  );
}

function ExternalItem({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${linkClass} inline-flex items-center gap-1.5`}
      >
        {children}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </li>
  );
}

export default function SiteFooter({ onLogin, onRegister }: SiteFooterProps) {
  return (
    <footer className="bg-slate-950 text-slate-400">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-5">
          <BrandMark tone="light" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed">
            Open-source hospital management: patients, prescriptions and staff, with a private workspace for every
            hospital.
          </p>
          <p className="mt-6 flex max-w-sm gap-2.5 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs leading-relaxed">
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary-400" aria-hidden="true" />
            <span>
              This is a demo. The live site holds sample data only, so please don't enter real patient information.
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7">
          <Column id="footer-product" title="Product">
            <li>
              <a href="#features" className={linkClass}>
                Features
              </a>
            </li>
            <li>
              <a href="#roles" className={linkClass}>
                Roles
              </a>
            </li>
            <li>
              <a href="#how-it-works" className={linkClass}>
                How it works
              </a>
            </li>
          </Column>

          <Column id="footer-account" title="Account">
            <li>
              <button type="button" onClick={onLogin} className={linkClass}>
                Log in
              </button>
            </li>
            <li>
              <button type="button" onClick={onRegister} className={linkClass}>
                Register a hospital
              </button>
            </li>
          </Column>

          <Column id="footer-developers" title="Developers">
            <ExternalItem href="/api/docs">API docs</ExternalItem>
            <ExternalItem href={REPO_URL}>Source code</ExternalItem>
            <ExternalItem href={`${REPO_URL}/issues`}>Report an issue</ExternalItem>
            <ExternalItem href={`${REPO_URL}/blob/main/LICENSE`}>License (MIT)</ExternalItem>
          </Column>
        </div>
      </div>

      <div className="border-t border-slate-800">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Ikbal Hussain. Open source under the MIT License.</p>
          <a href="#top" className={`${linkClass} inline-flex items-center gap-1.5 text-xs`}>
            Back to top
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
