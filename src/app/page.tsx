'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Manrope } from 'next/font/google';
import { ArrowUpRight, GraduationCap, MapPin, Menu, Search, X } from 'lucide-react';
import api from '@/lib/api';

const heading = Manrope({ subsets: ['latin'], weight: ['600', '700', '800'] });


const ROUTES = {
  internships: '/internships',
  internship: (id: string | number) => `/internships/${id}`,
  login: '/auth/login',
  register: '/auth/register',
  registerAlumni: '/auth/register?role=ALUMNI',
};

const PROFILE_ENDPOINT = '/auth/profile';
const REDIRECT_LOGGED_IN = false;

const DASHBOARD_BY_ROLE: Record<string, string> = {
  STUDENT: '/dashboard',
  HR: '/hr-dashboard',
  ALUMNI: '/alumni-dashboard',
  ADMIN: '/admin-dashboard',
};



interface Stats {
  totalStudents: number;
  totalInternships: number;
  totalCompanies: number;
  totalAlumni: number;
}
interface Internship {
  id: string | number;
  title: string;
  description?: string | null;
  location?: string | null;
  type?: string | null;
  workMode?: string | null;
  deadline?: string | null;
  skills?: string[] | null;
  company?: { name?: string | null; logoUrl?: string | null } | null;
}
interface Company {
  id: string | number;
  name: string;
  logoUrl?: string | null;
  industry?: string | null;
}
interface Alumnus {
  id: string | number;
  name: string;
  jobTitle?: string | null;
  company?: string | null;
  field?: string | null;
  helpAreas?: string[] | null;
  profileImageUrl?: string | null;
}
interface Category {
  name: string;
  count?: number;
}


const btnPrimary =
  'inline-flex items-center justify-center rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B3D26] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]';
const btnOutline =
  'inline-flex items-center justify-center rounded-lg border border-[#14532D] bg-white px-5 py-2.5 text-sm font-semibold text-[#14532D] transition hover:bg-[#EAF3EC] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]';
const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2F6B45]';


const toList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw?.results)) return raw.results;
  if (Array.isArray(raw?.internships)) return raw.internships;
  if (Array.isArray(raw?.data?.items)) return raw.data.items;
  if (Array.isArray(raw?.data?.internships)) return raw.data.internships;
  return [];
};


const str = (...v: any[]): string | null => {
  for (const x of v) if (typeof x === 'string' && x.trim()) return x.trim();
  return null;
};

const strList = (v: any): string[] | null => {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : x?.name)).filter((x): x is string => typeof x === 'string' && !!x.trim());
  if (typeof v === 'string' && v.trim()) return v.split(',').map((x) => x.trim()).filter(Boolean);
  return null;
};

const assetUrl = (p?: string | null): string | null => {
  if (!p) return null;
  if (/^(https?:)?\/\//.test(p)) return p;
  const base = String(api.defaults?.baseURL ?? '').replace(/\/$/, '');
  return `${base}/${p.replace(/\\/g, '/').replace(/^\.?\//, '')}`;
};

const normStats = (raw: any): Stats => {
  const o = raw?.data ?? raw ?? {};
  const n = (...v: any[]) => {
    for (const x of v) if (x !== undefined && x !== null && !Number.isNaN(Number(x))) return Number(x);
    return 0;
  };
  return {
    totalStudents: n(o.totalStudents, o.students),
    totalInternships: n(o.totalInternships, o.internships),
    totalCompanies: n(o.totalCompanies, o.companies),
    totalAlumni: n(o.totalAlumni, o.alumni),
  };
};

const normInternships = (raw: any): Internship[] =>
  toList(raw).map((r) => ({
    id: r.id,
    title: str(r.title) ?? 'Untitled internship',
    description: str(r.description),
    location: str(r.location, r.city),
    type: str(r.type, r.internshipType, r.employmentType),
    workMode: str(r.workMode, r.mode, r.workType),
    deadline: str(r.deadline, r.applicationDeadline, r.lastDate),
    skills: strList(r.skills),
    company: { name: str(r.company?.name, r.companyName), logoUrl: assetUrl(str(r.company?.logoUrl, r.company?.logo, r.companyLogo)) },
  }));

const normCompanies = (raw: any): Company[] =>
  toList(raw).map((r) => ({
    id: r.id,
    name: str(r.name, r.companyName) ?? 'Company',
    logoUrl: assetUrl(str(r.logoUrl, r.logo)),
    industry: str(r.industry),
  }));

const normAlumni = (raw: any): Alumnus[] =>
  toList(raw)
    .map((r) => ({
      id: r.id,
      name: str(r.name, r.fullName, [r.firstName, r.lastName].filter(Boolean).join(' ')) ?? '',
      jobTitle: str(r.jobTitle, r.designation, r.position, r.currentPosition, r.headline),
      company: str(typeof r.company === 'string' ? r.company : r.company?.name, r.companyName, r.currentCompany, r.organization),
      field: str(r.field, r.department, r.industry, r.domain),
      helpAreas: strList(r.helpAreas ?? r.expertise ?? r.skills),
      profileImageUrl: assetUrl(str(r.profileImageUrl, r.profilePictureUrl, r.profilePicture, r.avatar, r.image)),
    }))
    .filter((a) => a.name);

const normCategories = (raw: any): Category[] =>
  toList(raw)
    .map((r) => {
      if (typeof r === 'string') return { name: r };
      const c = Number(r.count ?? r.total ?? r.internshipCount ?? r._count);
      return { name: str(r.name, r.category, r.title, r.label) ?? '', count: Number.isFinite(c) ? c : undefined };
    })
    .filter((c) => c.name);

function useFetch<T>(url: string, normalize?: (raw: unknown) => T) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    api
      .get(url)
      .then((res) => setData(normalize ? normalize(res.data) : res.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [url, normalize]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, loading, error, retry: load };
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useInView<T extends Element>(threshold = 0.15) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced() || !('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

function Reveal({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.08);
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={`transition duration-700 ease-out ${inView ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'} ${className}`}>
      {children}
    </div>
  );
}

function CountUp({ value }: { value: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>(0.4);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduced()) {
      setN(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / 1000, 1);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);
  return <span ref={ref}>{n.toLocaleString('en-US')}</span>;
}

function formatDate(v?: string | null) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const Skeleton = ({ className = '' }: { className?: string }) => <div className={`animate-pulse rounded-xl bg-[#EAF3EC] motion-reduce:animate-none ${className}`} />;

function SectionHead({ kicker, title, text, right }: { kicker: string; title: string; text?: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className={eyebrow}>{kicker}</p>
        <h2 className={`${heading.className} mt-3 text-3xl font-bold tracking-tight text-[#171717] md:text-4xl`}>{title}</h2>
        {text && <p className="mt-3 max-w-xl text-[#737373]">{text}</p>}
      </div>
      {right}
    </div>
  );
}



function Logo() {
  return (
    <Link href="/" className="flex items-center space-x-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-blue-700 bg-transparent text-blue-700">
        <GraduationCap className="h-5 w-5 text-blue-700" />
      </div>
      <span className="text-xl font-extrabold tracking-tight text-blue-800">
        InternNova <span className="block text-[10px] font-semibold text-slate-400">Connect</span>
      </span>
    </Link>
  );
}


function Navbar({ dashboard, hasCompanies }: { dashboard: string | null; hasCompanies: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const scrollTo = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
  };

  const link = 'text-sm font-medium text-[#737373] transition-colors hover:text-[#14532D]';
  const links = (
    <>
      <Link href={ROUTES.internships} onClick={() => setOpen(false)} className={link}>
        Internships
      </Link>
      {hasCompanies && (
        <a href="#companies" onClick={scrollTo('companies')} className={link}>
          Companies
        </a>
      )}
      <a href="#alumni" onClick={scrollTo('alumni')} className={link}>
        Alumni
      </a>
    </>
  );

  return (
    <header className={`sticky top-0 z-40 bg-white/95 backdrop-blur-sm transition-shadow ${scrolled ? 'border-b border-[#E5E7EB] shadow-[0_1px_0_rgba(0,0,0,0.02)]' : 'border-b border-transparent'}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {links}
        </nav>
        <div className="hidden items-center gap-4 md:flex">
          {dashboard ? (
            <Link href={dashboard} className={btnPrimary}>
              Dashboard
            </Link>
          ) : (
            <>
              <Link href={ROUTES.login} className={link}>
                Login
              </Link>
              <Link href={ROUTES.register} className={btnPrimary}>
                Get Started
              </Link>
            </>
          )}
        </div>
        <button className="p-2 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-[#E5E7EB] bg-white md:hidden">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-5">
            {links}
            <div className="flex gap-3 pt-2">
              {dashboard ? (
                <Link href={dashboard} className={btnPrimary + ' flex-1'}>
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link href={ROUTES.login} className={btnOutline + ' flex-1'}>
                    Login
                  </Link>
                  <Link href={ROUTES.register} className={btnPrimary + ' flex-1'}>
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}


function Hero({ stats, categories }: { stats: ReturnType<typeof useFetch<Stats>>; categories: Category[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `${ROUTES.internships}?search=${encodeURIComponent(q)}` : ROUTES.internships);
  };

  const items = [
    { label: 'Available internships', value: stats.data?.totalInternships },
    { label: 'Partner companies', value: stats.data?.totalCompanies },
    { label: 'Registered students', value: stats.data?.totalStudents },
    { label: 'Alumni mentors', value: stats.data?.totalAlumni },
  ];

  return (
    <section className="bg-[#F7FAF7]">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-16 text-center md:pt-24">
        <p className={eyebrow + ' inline-block rounded-md bg-[#EAF3EC] px-3 py-1.5'}>Your ambition. Your next chapter.</p>
        <h1 className={`${heading.className} mx-auto mt-6 max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight text-[#14532D] md:text-6xl`}>
          Find the right opportunity to grow your career.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-[#737373] md:text-lg">
          Explore internships, connect with experienced alumni, and discover opportunities that help you take the next step.
        </p>

        <form onSubmit={submit} role="search" className="mx-auto mt-10 flex max-w-2xl items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-sm transition focus-within:border-[#14532D] focus-within:ring-2 focus-within:ring-[#14532D]/20">
          <Search className="ml-3 h-4 w-4 shrink-0 text-[#737373]" aria-hidden />
          <label htmlFor="hero-search" className="sr-only">
            Search internships
          </label>
          <input id="hero-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search internships, companies, or skills…" className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-sm text-[#171717] placeholder:text-[#737373] focus:outline-none" />
          <button type="submit" className={btnPrimary}>
            Search
          </button>
        </form>

        {categories.length > 0 && (
          <div className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
            {categories.slice(0, 6).map((c) => (
              <Link key={c.name} href={`${ROUTES.internships}?category=${encodeURIComponent(c.name)}`} className="rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#14532D] transition hover:border-[#14532D] hover:bg-[#EAF3EC]">
                {c.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mx-auto max-w-5xl px-5 pb-16 md:pb-20">
        {stats.error ? (
          <p className="text-center text-sm text-[#737373]">
            Could not load platform numbers.{' '}
            <button onClick={stats.retry} className="font-semibold text-[#14532D] underline underline-offset-4">
              Try again
            </button>
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-y-8 border-t border-[#E5E7EB] pt-10 md:grid-cols-4">
            {items.map((it, i) => (
              <div key={it.label} className={`text-center ${i > 0 ? 'md:border-l md:border-[#E5E7EB]' : ''} ${i % 2 === 1 ? 'border-l border-[#E5E7EB] md:border-l' : ''}`}>
                <dd className={`${heading.className} text-3xl font-bold tabular-nums text-[#171717] md:text-4xl`}>{stats.loading ? '–' : <CountUp value={it.value ?? 0} />}</dd>
                <dt className="mt-1 text-xs text-[#737373] md:text-sm">{it.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}


function InternshipCard({ item }: { item: Internship }) {
  const deadline = formatDate(item.deadline);
  const where = [item.location, item.workMode].filter(Boolean).join(' · ');
  const skills = Array.isArray(item.skills) ? item.skills.slice(0, 3) : [];
  return (
    <article className="group flex h-full flex-col rounded-xl border border-[#E5E7EB] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[#2F6B45] hover:shadow-[0_8px_24px_-12px_rgba(20,83,45,0.25)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {item.company?.logoUrl && (
            <img src={item.company.logoUrl} alt="" loading="lazy" className="h-7 w-7 rounded-md border border-[#E5E7EB] object-contain" />
          )}
          <p className={`${heading.className} truncate text-lg font-extrabold text-[#14532D]`}>{item.company?.name || 'Company'}</p>
        </div>
        {item.type && <span className="shrink-0 rounded-md bg-[#EAF3EC] px-2 py-1 text-[11px] font-semibold text-[#14532D]">{item.type}</span>}
      </div>
      <h3 className={`${heading.className} mt-5 text-lg font-bold leading-snug text-[#171717]`}>{item.title}</h3>
      {where && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-[#737373]">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {where}
        </p>
      )}
      {skills.length === 0 && item.description && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#737373]">{item.description}</p>}
      {skills.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {skills.map((s) => (
            <li key={s} className="rounded-md bg-[#F7FAF7] px-2 py-1 text-xs text-[#737373]">
              {s}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex items-end justify-between gap-3 pt-6">
        <div className="min-h-[2rem] text-xs text-[#737373]">
          {deadline && (
            <>
              Apply by
              <p className="text-sm font-semibold text-[#171717]">{deadline}</p>
            </>
          )}
        </div>
        <Link href={ROUTES.internship(item.id)} className={btnOutline + ' !px-4 !py-2'}>
          View Details
        </Link>
      </div>
    </article>
  );
}

function LatestInternships({ f }: { f: ReturnType<typeof useFetch<Internship[]>> }) {
  const list = Array.isArray(f.data) ? f.data : [];
  return (
    <section id="internships" className="scroll-mt-16 bg-white">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <Reveal>
          <SectionHead
            kicker="A good place to start"
            title="Explore latest opportunities"
            text="Fresh internships from companies on InternNova."
            right={
              <Link href={ROUTES.internships} className="inline-flex items-center gap-1 text-sm font-semibold text-[#14532D] hover:underline underline-offset-4">
                View all internships <ArrowUpRight className="h-4 w-4" />
              </Link>
            }
          />
        </Reveal>
        <div className="mt-10">
          {f.loading && (
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-56" />
              ))}
            </div>
          )}
          {f.error && (
            <p className="text-sm text-[#737373]">
              Could not load internships.{' '}
              <button onClick={f.retry} className="font-semibold text-[#14532D] underline underline-offset-4">
                Try again
              </button>
            </p>
          )}
          {!f.loading && !f.error && list.length === 0 && <p className="text-sm text-[#737373]">No internships are open right now. Please check back soon.</p>}
          {list.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2">
              {list.map((it, i) => (
                <Reveal key={it.id} delay={(i % 2) * 80}>
                  <InternshipCard item={it} />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}


function Categories({ list }: { list: Category[] }) {
  if (list.length === 0) return null;
  return (
    <section className="bg-[#F7FAF7]">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <Reveal>
          <SectionHead kicker="Find your direction" title="Explore by category" text="Pick a field and see what is open." />
        </Reveal>
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.slice(0, 6).map((c) => (
            <li key={c.name}>
              <Link href={`${ROUTES.internships}?category=${encodeURIComponent(c.name)}`} className="group flex items-center justify-between rounded-xl border border-transparent bg-[#EAF3EC] px-5 py-4 text-sm font-semibold text-[#14532D] transition hover:border-[#14532D] hover:bg-white">
                <span>{c.name}</span>
                <span className="flex items-center gap-2 text-xs font-medium text-[#2F6B45]">
                  {typeof c.count === 'number' && `${c.count} open`}
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}


function Companies({ list }: { list: Company[] }) {
  if (list.length === 0) return null;
  return (
    <section id="companies" className="scroll-mt-16 bg-white">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <Reveal>
          <SectionHead kicker="Hiring now" title="Companies on InternNova" />
        </Reveal>
        <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3">
          {list.slice(0, 6).map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] p-4 transition hover:border-[#2F6B45]">
              {c.logoUrl ? (
                <img src={c.logoUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-contain" />
              ) : (
                <span className={`${heading.className} flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#EAF3EC] text-sm font-bold text-[#14532D]`}>{c.name.charAt(0).toUpperCase()}</span>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold text-[#171717]">{c.name}</p>
                {c.industry && <p className="truncate text-xs text-[#737373]">{c.industry}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}


function AlumniSection({ f }: { f: ReturnType<typeof useFetch<Alumnus[]>> }) {
  const list = Array.isArray(f.data) ? f.data : [];
  return (
    <section id="alumni" className="scroll-mt-16 bg-[#F7FAF7]">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <Reveal>
          <SectionHead
            kicker="A little guidance goes a long way"
            title="Learn from those who've been there."
            text="Connect with experienced alumni, get career guidance, and request referrals from people already working in your field."
            right={
              <Link href={ROUTES.registerAlumni} className={btnOutline}>
                Join as alumni
              </Link>
            }
          />
        </Reveal>

        {f.loading && (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-44" />
            ))}
          </div>
        )}
        {list.length > 0 && (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {list.slice(0, 3).map((a, i) => (
              <Reveal key={a.id} delay={i * 80}>
                <article className="flex h-full flex-col rounded-xl border border-[#E5E7EB] bg-white p-6">
                  {a.field && <p className={eyebrow}>{a.field}</p>}
                  <div className="mt-3 flex items-center gap-3">
                    {a.profileImageUrl && (
                      <img src={a.profileImageUrl} alt="" loading="lazy" className="h-11 w-11 rounded-full border border-[#E5E7EB] object-cover" />
                    )}
                    <div className="min-w-0">
                      <h3 className={`${heading.className} text-lg font-bold text-[#171717]`}>{a.name}</h3>
                      {a.jobTitle && <p className="truncate text-sm text-[#171717]">{a.jobTitle}</p>}
                      {a.company && <p className="truncate text-sm text-[#737373]">at {a.company}</p>}
                    </div>
                  </div>
                  {Array.isArray(a.helpAreas) && a.helpAreas.length > 0 && (
                    <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">Can help with</p>
                      <p className="mt-1 text-sm text-[#171717]">{a.helpAreas.slice(0, 3).join(' · ')}</p>
                    </div>
                  )}
                  <Link href={ROUTES.login} className={btnOutline + ' mt-auto !py-2 w-full'}>
                    Connect
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}


function CallToAction() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-6xl px-5 py-16 md:py-20">
        <Reveal>
          <div className="rounded-2xl bg-[#14532D] px-6 py-16 text-center text-white md:px-12 md:py-20">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">Your future is worth exploring</p>
            <h2 className={`${heading.className} mx-auto mt-4 max-w-2xl text-3xl font-bold leading-tight tracking-tight md:text-5xl`}>Your next career opportunity starts here.</h2>
            <p className="mx-auto mt-4 max-w-md text-white/70">Join InternNova and take the first step toward building your professional future.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href={ROUTES.internships} className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#14532D] transition hover:bg-[#EAF3EC] active:scale-[0.98]">
                Explore Internships
              </Link>
              <Link href={ROUTES.register} className="inline-flex items-center justify-center rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 active:scale-[0.98]">
                Create an Account
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}


function Footer() {
  const l = 'text-sm text-[#737373] transition-colors hover:text-[#14532D]';
  return (
    <footer className="border-t border-[#E5E7EB] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-[#737373]">Connecting campus to career. Internships, alumni and opportunities to help you grow.</p>
        </div>
        <nav aria-label="Footer" className="flex gap-8">
          <Link href={ROUTES.internships} className={l}>
            Internships
          </Link>
          <Link href={ROUTES.login} className={l}>
            Login
          </Link>
          <Link href={ROUTES.register} className={l}>
            Register
          </Link>
        </nav>
      </div>
      <div className="mx-auto max-w-6xl border-t border-[#E5E7EB] px-5 py-6 text-xs text-[#737373]">© {new Date().getFullYear()} InternNova. All rights reserved.</div>
    </footer>
  );
}


export default function HomePage() {
  const router = useRouter();
  const stats = useFetch<Stats>('/public/stats', normStats);
  const internships = useFetch<Internship[]>('/public/featured-internships?limit=4', normInternships);
  const companies = useFetch<Company[]>('/public/companies?limit=6', normCompanies);
  const alumni = useFetch<Alumnus[]>('/public/alumni?limit=3', normAlumni);
  const categories = useFetch<Category[]>('/public/categories', normCategories);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'InternNova | Internships and alumni mentorship';
  }, []);

  useEffect(() => {
    api
      .get(PROFILE_ENDPOINT)
      .then((res) => {
        const r: string | null = res.data?.role ?? res.data?.user?.role ?? null;
        setUserRole(r);
        if (r && REDIRECT_LOGGED_IN) router.replace(DASHBOARD_BY_ROLE[r] ?? '/dashboard');
      })
      .catch(() => setUserRole(null));
  }, [router]);

  const cList = Array.isArray(companies.data) ? companies.data : [];
  const catList = Array.isArray(categories.data) ? categories.data : [];
  const dashboard = userRole ? DASHBOARD_BY_ROLE[userRole] ?? '/dashboard' : null;

  return (
    <div className="bg-white font-sans text-[#171717] antialiased">
      <Navbar dashboard={dashboard} hasCompanies={cList.length > 0} />
      <main>
        <Hero stats={stats} categories={catList} />
        <LatestInternships f={internships} />
        <Categories list={catList} />
        <Companies list={cList} />
        <AlumniSection f={alumni} />
        <CallToAction />
      </main>
      <Footer />
    </div>
  );
}
