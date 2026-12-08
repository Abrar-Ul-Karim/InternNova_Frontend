'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpLeft, ArrowUpRight, BriefcaseBusiness, Building2, Code2, GraduationCap, MapPin, Menu, Search, Tag, X } from 'lucide-react';
import api from '@/lib/api';




const ROUTES = {
  internships: '/internships',
  internship: (id: string | number) => `/internships/${id}`,
  login: '/auth/login',
  register: '/auth/register',
  registerAlumni: '/auth/register?role=ALUMNI',
};

const PROFILE_ENDPOINT = '/auth/me';
const REDIRECT_LOGGED_IN = false;

const DASHBOARD_BY_ROLE: Record<string, string> = {
  STUDENT: '/dashboard',
  HR: '/hr-dashboard',
  ALUMNI: '/alumni-dashboard',
  ADMIN: '/admin-dashboard',
};

const ENDPOINTS = {
  stats: '/public/stats',
  internships: '/public/featured-internships?limit=4',
  categories: '/public/categories',
  companies: '/public/companies?limit=6',
  alumni: '/public/alumni?limit=3',
};

const TTL: Record<string, number> = {
  [ENDPOINTS.stats]: 5 * 60_000,
  [ENDPOINTS.internships]: 2 * 60_000,
  [ENDPOINTS.categories]: 30 * 60_000,
  [ENDPOINTS.companies]: 30 * 60_000,
  [ENDPOINTS.alumni]: 30 * 60_000,
};


const REFRESH_EVENT = 'internnova:homepage-refresh';
const CACHE_PREFIX = 'internnova:home:v2:';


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
interface FetchResult<T> {
  data: T | null;
  loading: boolean;
  error: boolean;
  retry: () => void;
}


const btnPrimary =
  'inline-flex items-center justify-center rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B3D26] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]';
const btnOutline =
  'inline-flex items-center justify-center rounded-lg border border-[#14532D] bg-white px-5 py-2.5 text-sm font-semibold text-[#14532D] transition hover:bg-[#EAF3EC] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]';
const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2F6B45]';


const toList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;
  for (const key of ['data', 'items', 'results', 'internships']) {
    if (Array.isArray(raw?.[key])) return raw[key];
  }
  if (Array.isArray(raw?.data?.items)) return raw.data.items;
  if (Array.isArray(raw?.data?.internships)) return raw.data.internships;
  return [];
};

const str = (...values: any[]): string | null => {
  for (const v of values) if (typeof v === 'string' && v.trim()) return v.trim();
  return null;
};

const strList = (value: any): string[] | null => {
  if (Array.isArray(value)) {
    return value.map((x) => (typeof x === 'string' ? x : x?.name)).filter((x): x is string => typeof x === 'string' && !!x.trim());
  }
  if (typeof value === 'string' && value.trim()) return value.split(',').map((x) => x.trim()).filter(Boolean);
  return null;
};

const hasId = (x: any) => x?.id !== undefined && x?.id !== null;

const assetUrl = (path?: string | null): string | null => {
  if (!path) return null;
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:')) return path;
  const base = String(api.defaults?.baseURL ?? '').replace(/\/$/, '');
  return `${base}/${path.replace(/\\/g, '/').replace(/^\.?\//, '')}`;
};

const normStats = (raw: any): Stats => {
  const d = raw?.data ?? raw ?? {};
  const num = (...vs: any[]) => {
    for (const v of vs) if (v !== undefined && v !== null && !Number.isNaN(Number(v))) return Number(v);
    return 0;
  };
  return {
    totalStudents: num(d.totalStudents, d.students),
    totalInternships: num(d.totalInternships, d.internships),
    totalCompanies: num(d.totalCompanies, d.companies),
    totalAlumni: num(d.totalAlumni, d.alumni),
  };
};

const normInternships = (raw: any): Internship[] =>
  toList(raw)
    .filter(hasId)
    .map((i) => ({
      id: i.id,
      title: str(i.title) ?? 'Untitled internship',
      description: str(i.description),
      location: str(i.location, i.city),
      type: str(i.type, i.internshipType, i.employmentType),
      workMode: str(i.workMode, i.mode, i.workType),
      deadline: str(i.deadline, i.applicationDeadline, i.lastDate),
      skills: strList(i.skills),
      company: { name: str(i.company?.name, i.companyName), logoUrl: assetUrl(str(i.company?.logoUrl, i.company?.logo, i.companyLogo)) },
    }));

const normCompanies = (raw: any): Company[] =>
  toList(raw)
    .filter(hasId)
    .map((c) => ({ id: c.id, name: str(c.name, c.companyName) ?? 'Company', logoUrl: assetUrl(str(c.logoUrl, c.logo)), industry: str(c.industry) }));

const normAlumni = (raw: any): Alumnus[] =>
  toList(raw)
    .filter(hasId)
    .map((a) => ({
      id: a.id,
      name: str(a.name, a.fullName, [a.firstName, a.lastName].filter(Boolean).join(' ')) ?? '',
      jobTitle: str(a.jobTitle, a.designation, a.position, a.currentPosition, a.headline),
      company: str(typeof a.company === 'string' ? a.company : a.company?.name, a.companyName, a.currentCompany, a.organization),
      field: str(a.field, a.department, a.industry, a.domain),
      helpAreas: strList(a.helpAreas ?? a.expertise ?? a.skills),
      profileImageUrl: assetUrl(str(a.profileImageUrl, a.profilePictureUrl, a.profilePicture, a.avatar, a.image)),
    }))
    .filter((a) => a.name);

const normCategories = (raw: any): Category[] =>
  toList(raw)
    .map((c) => {
      if (typeof c === 'string') return { name: c };
      const count = Number(c.count ?? c.total ?? c.internshipCount ?? c._count);
      return { name: str(c.name, c.category, c.title, c.label) ?? '', count: Number.isFinite(count) ? count : undefined };
    })
    .filter((c) => c.name);

const inFlight = new Map<string, Promise<unknown>>();

function cacheKey(url: string) {
  return `${CACHE_PREFIX}${String(api.defaults.baseURL ?? '').replace(/\/$/, '')}:${url}`;
}

function readCache<T>(url: string): T | null {
  try {
    const raw = localStorage.getItem(cacheKey(url));
    if (!raw) return null;
    const entry = JSON.parse(raw) as { data: T; expiresAt: number };
    if (typeof entry?.expiresAt !== 'number' || entry.expiresAt <= Date.now() || !('data' in entry)) {
      localStorage.removeItem(cacheKey(url));
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function writeCache<T>(url: string, data: T) {
  try {
    localStorage.setItem(cacheKey(url), JSON.stringify({ data, expiresAt: Date.now() + (TTL[url] ?? 5 * 60_000) }));
  } catch {
  }
}

function request<T>(url: string, normalize: (raw: unknown) => T): Promise<T> {
  const existing = inFlight.get(url) as Promise<T> | undefined;
  if (existing) return existing;
  const p = api
    .get(url)
    .then((res) => normalize(res.data))
    .finally(() => inFlight.delete(url));
  inFlight.set(url, p);
  return p;
}

function useFetch<T>(url: string, normalize: (raw: unknown) => T): FetchResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const cached = readCache<T>(url);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(false);

    request(url, normalize)
      .then((result) => {
        if (!active) return;
        setData(result);
        writeCache(url, result);
      })
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [url, normalize, attempt]);

  useEffect(() => {
    const refresh = () => {
      try {
        localStorage.removeItem(cacheKey(url));
      } catch {
        /* ignore */
      }
      setAttempt((n) => n + 1);
    };
    window.addEventListener(REFRESH_EVENT, refresh);
    return () => window.removeEventListener(REFRESH_EVENT, refresh);
  }, [url]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, loading, error, retry };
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
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition duration-700 ease-out motion-reduce:transform-none motion-reduce:transition-none ${inView ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'} ${className}`}
    >
      {children}
    </div>
  );
}

function CountUp({ value }: { value: number }) {
  const [ref, inView] = useInView<HTMLSpanElement>(0.4);
  const [n, setN] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    if (!inView) return;
    const from = shown.current;
    if (reduced() || from === value) {
      shown.current = value;
      setN(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / 1000, 1);
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)));
      shown.current = v;
      setN(v);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value]);
  return <span ref={ref}>{n.toLocaleString('en-US')}</span>;
}


function formatDate(v?: string | null) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const Skeleton = ({ className = '' }: { className?: string }) => <div aria-hidden="true" className={`animate-pulse rounded-xl bg-[#EAF3EC] motion-reduce:animate-none ${className}`} />;

function SectionHead({ kicker, title, text, right }: { kicker: string; title: string; text?: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className={eyebrow}>{kicker}</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#171717] md:text-4xl">{title}</h2>
        {text && <p className="mt-3 max-w-xl text-[#737373]">{text}</p>}
      </div>
      {right}
    </div>
  );
}

const RetryLink = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="font-semibold text-[#14532D] underline underline-offset-4">
    Try again
  </button>
);

function Logo() {
  return (
    <Link href="/" className="flex items-center space-x-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-blue-700 bg-transparent text-blue-700">
        <GraduationCap className="h-5 w-5 text-blue-700" />
      </div>
      <span className="text-xl font-extrabold tracking-tight text-blue-800">
        InternNova
        <span className="block text-[10px] font-semibold text-slate-400">Connect</span>
      </span>
    </Link>
  );
}


function Navbar({ dashboard, hasCompanies }: { dashboard: string | null; hasCompanies: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setScrolled(window.scrollY > 8);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTo = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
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
  const auth = (mobile: boolean) =>
    dashboard ? (
      <Link href={dashboard} className={`${btnPrimary} ${mobile ? 'flex-1' : ''}`}>
        Dashboard
      </Link>
    ) : (
      <>
        <Link href={ROUTES.login} className={mobile ? `${btnOutline} flex-1` : link}>
          Login
        </Link>
        <Link href={ROUTES.register} className={`${btnPrimary} ${mobile ? 'flex-1' : ''}`}>
          Get Started
        </Link>
      </>
    );

  return (
    <header className={`sticky top-0 z-40 bg-white/95 backdrop-blur-sm transition-shadow ${scrolled ? 'border-b border-[#E5E7EB] shadow-[0_1px_0_rgba(0,0,0,0.02)]' : 'border-b border-transparent'}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {links}
        </nav>
        <div className="hidden items-center gap-4 md:flex">{auth(false)}</div>
        <button className="p-2 md:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((v) => !v)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-t border-[#E5E7EB] bg-white md:hidden">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-5">
            {links}
            <div className="flex gap-3 pt-2">{auth(true)}</div>
          </div>
        </nav>
      )}
    </header>
  );
}


interface Suggestion {
  id: string;
  label: string;
  subtitle: string;
  type: 'search' | 'internship' | 'company' | 'category' | 'skill';
  href: string;
}

const searchHref = (q: string) => `${ROUTES.internships}?search=${encodeURIComponent(q)}`;

const SUGGESTION_ICON: Record<Suggestion['type'], React.ReactNode> = {
  search: <Search className="h-4 w-4" />,
  internship: <BriefcaseBusiness className="h-4 w-4" />,
  company: <Building2 className="h-4 w-4" />,
  category: <Tag className="h-4 w-4" />,
  skill: <Code2 className="h-4 w-4" />,
};

function Hero({ stats, categories, internshipList, companyList }: { stats: FetchResult<Stats>; categories: Category[]; internshipList: Internship[]; companyList: Company[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const q = query.trim();

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!q) return [];
    const s = q.toLowerCase();
    const found: Suggestion[] = [];

    internshipList.forEach((i) => {
      const company = i.company?.name || '';
      if (i.title.toLowerCase().includes(s) || company.toLowerCase().includes(s)) {
        found.push({ id: `internship-${i.id}`, label: i.title, subtitle: company || 'Internship', type: 'internship', href: ROUTES.internship(i.id) });
      }
      i.skills?.forEach((skill) => {
        if (skill.toLowerCase().includes(s)) found.push({ id: `skill-${skill.toLowerCase()}`, label: skill, subtitle: 'Skill', type: 'skill', href: searchHref(skill) });
      });
    });
    companyList.forEach((c) => {
      if (c.name.toLowerCase().includes(s)) found.push({ id: `company-${c.id}`, label: c.name, subtitle: c.industry || 'Company', type: 'company', href: searchHref(c.name) });
    });
    categories.forEach((c) => {
      if (c.name.toLowerCase().includes(s)) found.push({ id: `category-${c.name.toLowerCase()}`, label: c.name, subtitle: 'Category', type: 'category', href: `${ROUTES.internships}?category=${encodeURIComponent(c.name)}` });
    });

    const seen = new Set<string>();
    const unique = found.filter((x) => !seen.has(x.id) && !!seen.add(x.id)).slice(0, 6);
    return [{ id: 'search-all', label: `Search all internships for “${q}”`, subtitle: 'Press Enter', type: 'search', href: searchHref(q) }, ...unique];
  }, [q, internshipList, companyList, categories]);

  const go = (href: string) => {
    setOpen(false);
    setActiveIndex(-1);
    router.push(href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && suggestions.length) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp' && suggestions.length) {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = open && activeIndex >= 0 ? suggestions[activeIndex] : null;
      go(chosen ? chosen.href : q ? searchHref(q) : ROUTES.internships);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const items = [
    { label: 'Available internships', value: stats.data?.totalInternships },
    { label: 'Partner companies', value: stats.data?.totalCompanies },
    { label: 'Registered students', value: stats.data?.totalStudents },
    { label: 'Alumni mentors', value: stats.data?.totalAlumni },
  ];
  const listOpen = open && suggestions.length > 0;

  return (
    <section className="bg-[#F7FAF7]">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-16 text-center md:pt-24">
        <p className={`${eyebrow} inline-block rounded-md bg-[#EAF3EC] px-3 py-1.5`}>Your ambition. Your next chapter.</p>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-tight text-[#14532D] md:text-6xl">Find the right opportunity to grow your career.</h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-[#737373] md:text-lg">
          Explore internships, connect with experienced alumni, and discover opportunities that help you take the next step.
        </p>

        <div ref={boxRef} className="relative mx-auto mt-10 max-w-2xl text-left">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              go(q ? searchHref(q) : ROUTES.internships);
            }}
            className="relative z-20 flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white p-2 shadow-sm transition focus-within:border-[#14532D] focus-within:ring-2 focus-within:ring-[#14532D]/20"
          >
            <Search className="ml-3 h-5 w-5 shrink-0 text-[#737373]" aria-hidden />
            <label htmlFor="hero-search" className="sr-only">
              Search internships, companies, or skills
            </label>
            <input
              id="hero-search"
              type="text"
              role="combobox"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                setActiveIndex(-1);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder="Search internships, companies, or skills..."
              aria-autocomplete="list"
              aria-expanded={listOpen}
              aria-controls="hero-suggestions"
              aria-activedescendant={listOpen && activeIndex >= 0 ? `hero-option-${activeIndex}` : undefined}
              className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm text-[#171717] placeholder:text-[#737373] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setOpen(false);
                  setActiveIndex(-1);
                }}
                className="rounded-md p-2 text-[#737373] transition hover:bg-[#F7FAF7] hover:text-[#14532D]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button type="submit" className={btnPrimary}>
              Search
            </button>
          </form>

          {listOpen && (
            <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
              <p className="border-b border-[#E5E7EB] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-[#737373]">Quick matches</p>
              <div id="hero-suggestions" role="listbox" aria-label="Search suggestions" className="max-h-80 overflow-y-auto p-2">
                {suggestions.map((s, i) => (
                  <button
                    key={s.id}
                    id={`hero-option-${i}`}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === i}
                    onMouseEnter={() => setActiveIndex(i)}
                    onClick={() => go(s.href)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition ${activeIndex === i ? 'bg-[#EAF3EC]' : 'hover:bg-[#F7FAF7]'}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF3EC] text-[#14532D]">{SUGGESTION_ICON[s.type]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[#171717]">{s.label}</span>
                      <span className="mt-0.5 block text-xs text-[#737373]">{s.subtitle}</span>
                    </span>
                    <ArrowUpLeft className="h-4 w-4 shrink-0 text-[#A3A3A3]" aria-hidden />
                  </button>
                ))}
              </div>
              <p className="border-t border-[#E5E7EB] px-4 py-3 text-[11px] text-[#A3A3A3]">Use ↑ ↓ to navigate · Enter to select · Esc to close</p>
            </div>
          )}
        </div>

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
        {stats.error && !stats.data ? (
          <p className="text-center text-sm text-[#737373]">
            Could not load platform numbers. <RetryLink onClick={stats.retry} />
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-y-8 border-t border-[#E5E7EB] pt-10 md:grid-cols-4">
            {items.map((it, i) => (
              <div key={it.label} className={`flex flex-col-reverse text-center ${i > 0 ? 'md:border-l md:border-[#E5E7EB]' : ''} ${i % 2 === 1 ? 'border-l border-[#E5E7EB] md:border-l' : ''}`}>
                <dt className="mt-1 text-xs text-[#737373] md:text-sm">{it.label}</dt>
                <dd className="text-3xl font-bold tabular-nums text-[#171717] md:text-4xl">{stats.loading && !stats.data ? '–' : <CountUp value={it.value ?? 0} />}</dd>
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
    <article className="group flex h-full flex-col rounded-xl border border-[#E5E7EB] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[#2F6B45] hover:shadow-[0_8px_24px_-12px_rgba(20,83,45,0.25)] motion-reduce:hover:translate-y-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {item.company?.logoUrl && <Image src={item.company.logoUrl} alt="" width={28} height={28} unoptimized loading="lazy" className="h-7 w-7 shrink-0 rounded-md border border-[#E5E7EB] object-contain" />}
          <p className="truncate text-lg font-extrabold text-[#14532D]">{item.company?.name || 'Company'}</p>
        </div>
        {item.type && <span className="shrink-0 rounded-md bg-[#EAF3EC] px-2 py-1 text-[11px] font-semibold text-[#14532D]">{item.type}</span>}
      </div>
      <h3 className="mt-5 text-lg font-bold leading-snug text-[#171717]">{item.title}</h3>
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
        <Link href={ROUTES.internship(item.id)} className={`${btnOutline} !px-4 !py-2`}>
          View Details
        </Link>
      </div>
    </article>
  );
}

function LatestInternships({ f }: { f: FetchResult<Internship[]> }) {
  const list = f.data ?? [];
  return (
    <section id="internships" className="scroll-mt-16 bg-white">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-24">
        <Reveal>
          <SectionHead
            kicker="A good place to start"
            title="Explore latest opportunities"
            text="Fresh internships from companies on InternNova."
            right={
              <Link href={ROUTES.internships} className="inline-flex items-center gap-1 text-sm font-semibold text-[#14532D] underline-offset-4 hover:underline">
                View all internships <ArrowUpRight className="h-4 w-4" />
              </Link>
            }
          />
        </Reveal>
        <div className="mt-10">
          {f.loading && !f.data && (
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-56" />
              ))}
            </div>
          )}
          {f.error && !f.data && (
            <p className="text-sm text-[#737373]">
              Could not load internships. <RetryLink onClick={f.retry} />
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
                <Image src={c.logoUrl} alt="" width={40} height={40} unoptimized loading="lazy" className="h-10 w-10 shrink-0 rounded-md object-contain" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#EAF3EC] text-sm font-bold text-[#14532D]">{c.name.charAt(0).toUpperCase()}</span>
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


function AlumniSection({ f }: { f: FetchResult<Alumnus[]> }) {
  const list = f.data ?? [];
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

        {f.loading && !f.data && (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <Skeleton key={n} className="h-44" />
            ))}
          </div>
        )}
        {f.error && !f.data && (
          <p className="mt-8 text-sm text-[#737373]">
            Could not load alumni. <RetryLink onClick={f.retry} />
          </p>
        )}

        {list.length > 0 && (
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {list.slice(0, 3).map((a, i) => (
              <Reveal key={a.id} delay={i * 80}>
                <article className="flex h-full flex-col rounded-xl border border-[#E5E7EB] bg-white p-6">
                  {a.field && <p className={eyebrow}>{a.field}</p>}
                  <div className="mt-3 flex items-center gap-3">
                    {a.profileImageUrl && <Image src={a.profileImageUrl} alt="" width={44} height={44} unoptimized loading="lazy" className="h-11 w-11 shrink-0 rounded-full border border-[#E5E7EB] object-cover" />}
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-[#171717]">{a.name}</h3>
                      {a.jobTitle && <p className="truncate text-sm text-[#171717]">{a.jobTitle}</p>}
                      {a.company && <p className="truncate text-sm text-[#737373]">at {a.company}</p>}
                    </div>
                  </div>
                  {a.helpAreas && a.helpAreas.length > 0 && (
                    <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">Can help with</p>
                      <p className="mt-1 text-sm text-[#171717]">{a.helpAreas.slice(0, 3).join(' · ')}</p>
                    </div>
                  )}
                  <Link href={ROUTES.login} className={`${btnOutline} mt-auto w-full !py-2`}>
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
            <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-bold leading-tight tracking-tight md:text-5xl">Your next career opportunity starts here.</h2>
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
  const link = 'text-sm text-[#737373] transition-colors hover:text-[#14532D]';
  return (
    <footer className="border-t border-[#E5E7EB] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-[#737373]">Connecting campus to career. Internships, alumni and opportunities to help you grow.</p>
        </div>
        <nav aria-label="Footer" className="flex gap-8">
          <Link href={ROUTES.internships} className={link}>
            Internships
          </Link>
          <Link href={ROUTES.login} className={link}>
            Login
          </Link>
          <Link href={ROUTES.register} className={link}>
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
  const stats = useFetch<Stats>(ENDPOINTS.stats, normStats);
  const internships = useFetch<Internship[]>(ENDPOINTS.internships, normInternships);
  const companies = useFetch<Company[]>(ENDPOINTS.companies, normCompanies);
  const alumni = useFetch<Alumnus[]>(ENDPOINTS.alumni, normAlumni);
  const categories = useFetch<Category[]>(ENDPOINTS.categories, normCategories);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'InternNova | Internships and alumni mentorship';
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get(PROFILE_ENDPOINT)
      .then((res) => {
        if (!active) return;
        const role: string | null = res.data?.user?.role ?? res.data?.role ?? null;
        setUserRole(role);
        if (role && REDIRECT_LOGGED_IN) router.replace(DASHBOARD_BY_ROLE[role] ?? '/dashboard');
      })
      .catch(() => active && setUserRole(null));
    return () => {
      active = false;
    };
  }, [router]);

  const companyList = companies.data ?? [];
  const categoryList = categories.data ?? [];
  const dashboard = userRole ? DASHBOARD_BY_ROLE[userRole] ?? '/dashboard' : null;

  return (
    <div className="bg-white font-sans text-[#171717] antialiased">
      <Navbar dashboard={dashboard} hasCompanies={companyList.length > 0} />
      <main>
        <Hero stats={stats} categories={categoryList} internshipList={internships.data ?? []} companyList={companyList} />
        <LatestInternships f={internships} />
        <Categories list={categoryList} />
        <Companies list={companyList} />
        <AlumniSection f={alumni} />
        <CallToAction />
      </main>
      <Footer />
    </div>
  );
}
