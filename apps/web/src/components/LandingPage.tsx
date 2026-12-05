import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  FileText,
  LayoutDashboard,
  LockKeyhole,
  Stethoscope,
  UserCog,
  UserRoundPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import BrandMark from './BrandMark';
import LoginModal from './LoginModal';
import RegisterModal from './RegisterModal';
import DashboardPreview from './landing/DashboardPreview';
import SiteFooter from './landing/SiteFooter';

interface LandingPageProps {
  onAuthSuccess: () => void;
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2';
const primaryButton = `inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 ${focusRing}`;
const secondaryButton = `inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 shadow-sm transition-colors hover:border-slate-400 hover:bg-slate-50 ${focusRing}`;

const navLinks = [
  { href: '#features', label: 'Features' },
  { href: '#roles', label: 'Roles' },
  { href: '#how-it-works', label: 'How it works' },
];

const stack = ['React', 'TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'Prisma'];

// Only what the app's screens let people do today (not just what the API allows): keep this in step with the
// product, so a visitor who tries the demo finds every feature listed here.
const features: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Users,
    title: 'Patient records',
    text: 'Register outpatients (OPD) and admitted patients (IPD) with age, contact details and admission date. Find anyone by name or phone, filter by type or status, update details and discharge.',
  },
  {
    icon: FileText,
    title: 'Digital prescriptions',
    text: 'Doctors write the diagnosis, medicines and notes for a patient, and every prescription is kept in one dated list. Doctors can correct or remove their own.',
  },
  {
    icon: UserCog,
    title: 'Staff management',
    text: 'Admins add doctors, receptionists and other admins, each with their own login and role, and can change roles, reset passwords or remove access.',
  },
  {
    icon: LayoutDashboard,
    title: 'Dashboard at a glance',
    text: 'Patients, active patients, prescriptions and the OPD and IPD split as soon as you log in. Admins also see staff numbers.',
  },
  {
    icon: Building2,
    title: 'A private workspace per hospital',
    text: "Every record belongs to one hospital, and the server checks it on every request. No hospital can see another's data.",
  },
  {
    icon: LockKeyhole,
    title: 'Secure sign-in',
    text: "Logins live in cookies that page scripts can't read, login attempts are rate-limited, and idle logins end on their own.",
  },
];

const roles: { icon: LucideIcon; title: string; summary: string; can: string[] }[] = [
  {
    icon: UserCog,
    title: 'Hospital admin',
    summary: 'Runs the workspace',
    can: ['Adds staff and gives each a role', 'Sees every patient and prescription', 'Registers patients'],
  },
  {
    icon: Stethoscope,
    title: 'Doctor',
    summary: 'Treats patients',
    can: ['Writes prescriptions', 'Sees every patient and prescription', 'Registers patients'],
  },
  {
    icon: UserRoundPlus,
    title: 'Receptionist',
    summary: 'Runs the front desk',
    can: ['Registers new patients', 'Finds patients by name or phone', 'No access to prescriptions or staff'],
  },
];

const steps = [
  { title: 'Register your hospital', text: "Create your hospital's workspace. You become its first admin." },
  { title: 'Add your team', text: 'Give each doctor and receptionist their own login and the right role.' },
  {
    title: 'Start seeing patients',
    text: 'Register patients, write prescriptions and follow it all from the dashboard.',
  },
];

function SectionHeading({ id, eyebrow, title, text }: { id: string; eyebrow: string; title: string; text: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">{eyebrow}</p>
      <h2 id={id} className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        {title}
      </h2>
      <p className="mt-4 text-lg leading-relaxed text-slate-600">{text}</p>
    </div>
  );
}

export default function LandingPage({ onAuthSuccess }: LandingPageProps) {
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const openLogin = () => setShowLogin(true);
  const openRegister = () => setShowRegister(true);

  // The page appears only after the login check, so the browser's own jump to /#roles found nothing to scroll to.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView();
  }, []);

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <nav
          aria-label="Main"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
        >
          <a href="#top" className={`shrink-0 rounded-lg ${focusRing}`} aria-label="Medi Cloud, back to top">
            <BrandMark compact />
          </a>
          <ul className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a href={link.href} className={`rounded transition-colors hover:text-slate-900 ${focusRing}`}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={openLogin}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:text-primary-700 ${focusRing}`}
            >
              Log in
            </button>
            <button type="button" onClick={openRegister} className={`${primaryButton} px-4 py-2 text-sm`}>
              {/* One text item, so the button's flex gap doesn't open up between the two words. */}
              <span>
                Register<span className="hidden sm:inline"> hospital</span>
              </span>
            </button>
          </div>
        </nav>
      </header>

      <main>
        <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary-50/80 via-white to-white" />
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-2 lg:px-8 lg:pb-28 lg:pt-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-primary-100 bg-white px-3 py-1 text-xs font-medium text-primary-700 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Open-source hospital management
              </p>
              <h1
                id="hero-title"
                className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1]"
              >
                Your hospital's records, in one <span className="text-primary-600">secure workspace</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
                Patients, prescriptions and staff in one place. Every hospital gets its own private workspace, and each
                person gets the pages their role needs.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={openRegister} className={`${primaryButton} px-6 py-3 text-base`}>
                  Register your hospital
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={openLogin} className={`${secondaryButton} px-6 py-3 text-base`}>
                  Try the live demo
                </button>
              </div>
              <p className="mt-4 text-sm text-slate-500">Free to use. Demo accounts are listed on the log-in screen.</p>
            </div>
            <DashboardPreview />
          </div>
        </section>

        <section aria-label="Built with" className="border-y border-slate-100 bg-slate-50/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-sm sm:px-6 lg:px-8">
            <span className="font-medium text-slate-500">Built with</span>
            {stack.map((name) => (
              <span key={name} className="font-semibold text-slate-700">
                {name}
              </span>
            ))}
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="scroll-mt-16 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              id="features-title"
              eyebrow="Features"
              title="What a hospital needs every day"
              text="The daily work of a small hospital, from the front desk to the doctor's desk."
            />
            <ul className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <li
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="roles" aria-labelledby="roles-title" className="scroll-mt-16 bg-slate-50 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              id="roles-title"
              eyebrow="Roles"
              title="The right access for every role"
              text="Each person logs in with their own account and sees only the pages their job needs."
            />
            <ul className="mt-14 grid gap-6 md:grid-cols-3">
              {roles.map(({ icon: Icon, title, summary, can }) => (
                <li key={title} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-semibold text-slate-900">{title}</h3>
                      <p className="text-sm text-slate-500">{summary}</p>
                    </div>
                  </div>
                  <ul className="mt-6 space-y-3">
                    {can.map((item) => (
                      <li key={item} className="flex gap-3 text-sm text-slate-600">
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-600" aria-hidden="true" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-16 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              id="how-title"
              eyebrow="How it works"
              title="Up and running in three steps"
              text="No installation: everything runs in the browser."
            />
            <ol className="mt-14 grid gap-6 md:grid-cols-3">
              {steps.map((step, i) => (
                <li key={step.title} className="relative rounded-2xl border border-slate-200 p-7">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-5 font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="cta-title" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 sm:pb-24 lg:px-8">
          <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary-700 to-primary-900 px-6 py-14 text-center shadow-xl sm:px-12">
            <h2 id="cta-title" className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              See it with demo data
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-primary-100">
              Log in with a demo account to look around, or register your own hospital to start fresh.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={openLogin}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-base font-semibold text-primary-700 shadow-sm transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-800"
              >
                Try the live demo
              </button>
              <button
                type="button"
                onClick={openRegister}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/40 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-800"
              >
                Register your hospital
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter onLogin={openLogin} onRegister={openRegister} />

      {showLogin && <LoginModal onClose={() => setShowLogin(false)} onSuccess={onAuthSuccess} />}
      {showRegister && <RegisterModal onClose={() => setShowRegister(false)} onSuccess={onAuthSuccess} />}
    </div>
  );
}
