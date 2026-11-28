"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Archive,
  ArrowUpRight,
  Bot,
  BrainCircuit,
  BriefcaseBusiness,
  Clock3,
  CalendarDays,
  CloudSun,
  Command,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  Link2,
  MapPin,
  MessagesSquare,
  NotebookPen,
  Palette,
  Power,
  Radar,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Workflow,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { defaultConfig, normalizeEnglishConfig, StartpageConfig } from "./startpage-config";
import NotesModal from "./NotesModal";
import { AppointmentSummary } from "./Appointments";
import TaurusTicker from "./TaurusTicker";
import { agencySectionFromHash, type AgencySection } from "./agency-model";

const AgencyWorkspace = dynamic(() => import("./AgencyWorkspace"), { ssr: false });

const STORAGE_KEY = "startpage-config-v1";
const IDLE_TIMEOUT_MS = 120_000;

type WeatherData = {
  temp: number;
  feels: number;
  text: string;
  high: number;
  low: number;
  rain: number;
  wind: number;
};

type MarketData = Record<string, { value: string; change: string }>;
type SearchItem = { name: string; url: string; group: string };
type StatePayload = { config?: StartpageConfig; canEdit?: boolean; hasStoredState?: boolean };

type FolderSlide =
  | {
      id: string;
      kind: "links";
      title: string;
      subtitle: string;
      links: { name: string; url: string; note?: string }[];
    }
  | { id: string; kind: "projects"; title: string; subtitle: string }
  | { id: string; kind: "daily"; title: string; subtitle: string }
  | { id: string; kind: "system"; title: string; subtitle: string }
  | { id: string; kind: "agency"; title: string; subtitle: string }
  | { id: string; kind: "history"; title: string; subtitle: string; href: string };

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 120 : -120,
    opacity: 0,
    scale: 0.965,
    filter: "blur(8px)",
  }),
  center: { x: 0, opacity: 1, scale: 1, filter: "blur(0px)" },
  exit: (direction: number) => ({
    x: direction < 0 ? 120 : -120,
    opacity: 0,
    scale: 0.965,
    filter: "blur(8px)",
  }),
};

function greetingForHour(hour: number) {
  if (hour < 5) return "Good night, Ömer.";
  if (hour < 12) return "Good morning, Ömer.";
  if (hour < 18) return "Good afternoon, Ömer.";
  return "Good evening, Ömer.";
}

function faviconUrl(url: string) {
  try {
    const hostname = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`;
  } catch {
    return "https://www.google.com/s2/favicons?domain=google.com&sz=128";
  }
}

function iconForSlide(slide: FolderSlide): LucideIcon {
  if (slide.kind === "agency") return BriefcaseBusiness;
  if (slide.kind === "projects") return FolderKanban;
  if (slide.kind === "daily") return Activity;
  if (slide.kind === "system") return SlidersHorizontal;
  if (slide.kind === "history") return Archive;

  const title = slide.title.toLocaleLowerCase("en-US");
  if (title.includes("work") || title.includes("tool")) return Workflow;
  if (title.includes("ai") || title.includes("artificial")) return BrainCircuit;
  if (title.includes("design")) return Palette;
  if (title.includes("social") || title.includes("communication")) return MessagesSquare;
  if (title.includes("research")) return Radar;
  return LayoutDashboard;
}

export default function Home() {
  const [launched, setLaunched] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [logoMissing, setLogoMissing] = useState(false);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(new Date());
  const [config, setConfig] = useState<StartpageConfig>(defaultConfig);
  const [weather, setWeather] = useState<Record<string, WeatherData>>({});
  const [markets, setMarkets] = useState<MarketData>({});
  const [canEdit, setCanEdit] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [agencySection, setAgencySection] = useState<AgencySection | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const wheelLockRef = useRef(0);
  const idleTimerRef = useRef<number | null>(null);

  const greeting = config.greeting?.trim() || greetingForHour(now.getHours());
  const date = useMemo(
    () => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(now),
    [now],
  );

  const slides = useMemo<FolderSlide[]>(
    () => [
      { id: "agency", kind: "agency", title: "Agency", subtitle: "Sales, studio and project operations" },
      { id: "system", kind: "system", title: "System", subtitle: "Notes, management and Taurus Agent" },
      ...config.folders.map((folder, index) => ({
        id: `folder-${index}-${folder.title}`,
        kind: "links" as const,
        title: folder.title,
        subtitle: folder.subtitle,
        links: folder.links,
      })),
      { id: "projects", kind: "projects", title: "Projects", subtitle: "Active work and live deployments" },
      { id: "daily", kind: "daily", title: "Daily", subtitle: "Weather, markets and today's status" },
      { id: "history-archived", kind: "history", title: "The History Archived", subtitle: "Documentary production command center", href: "/history" },
    ],
    [config.folders],
  );

  const allItems = useMemo<SearchItem[]>(
    () => [
      ...config.projects.map((project) => ({ name: project.name, url: project.url, group: "Projects" })),
      ...config.folders.flatMap((folder) =>
        folder.links.map((link) => ({ name: link.name, url: link.url, group: folder.title })),
      ),
    ],
    [config],
  );

  const results = query.trim()
    ? allItems
        .filter((item) =>
          `${item.name} ${item.group}`.toLocaleLowerCase("en-US").includes(query.toLocaleLowerCase("en-US")),
        )
        .slice(0, 8)
    : [];

  const normalizedIndex = activeIndex % slides.length;
  const currentSlide = slides[normalizedIndex];
  const leftIndex = (normalizedIndex - 1 + slides.length) % slides.length;
  const rightIndex = (normalizedIndex + 1) % slides.length;
  const folderIsOpen = openFolderId === currentSlide.id;
  const CurrentIcon = iconForSlide(currentSlide);
  const LeftIcon = iconForSlide(slides[leftIndex]);
  const RightIcon = iconForSlide(slides[rightIndex]);

  const openAgency = useCallback((section: AgencySection = "overview") => {
    setAgencySection(section);
    window.history.replaceState(null, "", `#agency/${section}`);
  }, []);
  const closeAgency = useCallback(() => {
    setAgencySection(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);
  useEffect(() => {
    const sync = () => {
      const section = agencySectionFromHash(window.location.hash);
      setAgencySection(section);
      if (section) { setLaunched(true); setWorkspaceOpen(true); }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function launchAndFocus() {
    setLaunched(true);
    setWorkspaceOpen(true);
    window.setTimeout(() => searchRef.current?.focus(), 650);
  }

  function enterStandby() {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    setOpenFolderId(null);
    setNotesOpen(false);
    setQuery("");
    setWorkspaceOpen(false);
    setLaunched(false);
    searchRef.current?.blur();
  }

  function paginate(nextDirection: number) {
    setOpenFolderId(null);
    setDirection(nextDirection);
    setActiveIndex((previous) => (previous + nextDirection + slides.length) % slides.length);
  }

  function selectSlide(index: number) {
    if (index === normalizedIndex) return;
    setOpenFolderId(null);
    setDirection(index > normalizedIndex ? 1 : -1);
    setActiveIndex(index);
  }

  function openNotes() {
    if (!canEdit) {
      window.location.href = "/giris";
      return;
    }
    setNotesOpen(true);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    if (results[0]) {
      window.location.href = results[0].url;
      return;
    }
    window.location.href = /^https?:\/\//i.test(value)
      ? value
      : `https://www.google.com/search?q=${encodeURIComponent(value)}`;
  }

  function handleWheel(event: React.WheelEvent<HTMLElement>) {
    if (!workspaceOpen || folderIsOpen) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(delta) < 20) return;

    const timestamp = Date.now();
    if (timestamp - wheelLockRef.current < 520) return;

    event.preventDefault();
    wheelLockRef.current = timestamp;
    paginate(delta > 0 ? 1 : -1);
  }

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const stored = { ...defaultConfig, ...JSON.parse(raw) } as StartpageConfig;
        setConfig(normalizeEnglishConfig(stored));
      } catch {}
    }

    async function loadState() {
      try {
        const response = await fetch("/api/state", { cache: "no-store" });
        const data = (await response.json()) as StatePayload;
        setCanEdit(Boolean(data.canEdit));
        if (response.ok && data.hasStoredState && data.config) {
          const nextConfig = normalizeEnglishConfig(data.config);
          setConfig(nextConfig);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextConfig));
        }
      } catch {}
    }

    loadState();
    const timer = window.setInterval(() => setNow(new Date()), 1000);

    const onKey = (event: KeyboardEvent) => {
      if (agencySection) return;
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        launchAndFocus();
      }
      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        launchAndFocus();
      }
      if (event.key === "ArrowLeft" && workspaceOpen && !isTyping) paginate(-1);
      if (event.key === "ArrowRight" && workspaceOpen && !isTyping) paginate(1);
      if (event.key === "Escape") {
        if (openFolderId) {
          setOpenFolderId(null);
          return;
        }
        setQuery("");
        setNotesOpen(false);
        searchRef.current?.blur();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [workspaceOpen, slides.length, openFolderId, agencySection]);

  useEffect(() => {
    if (!launched || agencySection) {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    const resetIdleTimer = () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(enterStandby, IDLE_TIMEOUT_MS);
    };

    resetIdleTimer();
    window.addEventListener("pointermove", resetIdleTimer, { passive: true });
    window.addEventListener("pointerdown", resetIdleTimer, { passive: true });
    window.addEventListener("keydown", resetIdleTimer);
    window.addEventListener("touchstart", resetIdleTimer, { passive: true });
    window.addEventListener("wheel", resetIdleTimer, { passive: true });

    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      window.removeEventListener("pointermove", resetIdleTimer);
      window.removeEventListener("pointerdown", resetIdleTimer);
      window.removeEventListener("keydown", resetIdleTimer);
      window.removeEventListener("touchstart", resetIdleTimer);
      window.removeEventListener("wheel", resetIdleTimer);
    };
  }, [launched, agencySection]);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      config.cities.map(async (city) => {
        const params = new URLSearchParams({
          lat: String(city.latitude),
          lon: String(city.longitude),
          timezone: city.timezone || "auto",
        });
        const response = await fetch(`/api/weather?${params}`);
        if (!response.ok) throw new Error("weather");
        return [`${city.name}-${city.country}`, await response.json()] as const;
      }),
    )
      .then((entries) => {
        if (!cancelled) setWeather(Object.fromEntries(entries));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [config.cities]);

  useEffect(() => {
    const symbols = config.markets.map((item) => item.symbol).filter(Boolean).join(",");
    if (!symbols) return;
    fetch(`/api/markets?symbols=${encodeURIComponent(symbols)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setMarkets)
      .catch(() => {});
  }, [config.markets]);

  function renderSlideContent(slide: FolderSlide) {
    if (slide.kind === "agency") {
      return <div className="systemFolderGrid">
        {([
          ["overview", "Agency workspace", "Sales, studio, clients and project delivery", BriefcaseBusiness],
          ["world", "World", "Live visitor intelligence and globe", Radar],
          ["projects", "Project operations", "Projects, proposals and delivery", FolderKanban],
          ["control", "AI controls", "Execution state and request limits", SlidersHorizontal],
        ] as const).map(([section, title, note, Icon]) => <button key={section} type="button" onClick={() => openAgency(section)}><Icon size={23} /><span><strong>{title}</strong><small>{note}</small></span><ArrowUpRight size={17} /></button>)}
      </div>;
    }
    if (slide.kind === "links") {
      return (
        <div className="folderLinkGrid">
          {slide.links.map((link) => (
            <a href={link.url} target="_blank" rel="noreferrer" key={`${slide.id}-${link.name}`}>
              <span className="taurusLinkIcon">
                <img src={faviconUrl(link.url)} alt="" />
              </span>
              <span>
                <strong>{link.name}</strong>
                <small>{link.note || "Open link"}</small>
              </span>
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
      );
    }

    if (slide.kind === "projects") {
      return (
        <div className="projectFolderGrid">
          {config.projects.map((project, index) => (
            <a href={project.url} target="_blank" rel="noreferrer" key={project.name}>
              <span className="projectNumber">{String(index + 1).padStart(2, "0")}</span>
              <span className="taurusLinkIcon">
                <img src={faviconUrl(project.url)} alt="" />
              </span>
              <div>
                <strong>{project.name}</strong>
                <small>{project.status || "Active project"}</small>
              </div>
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
      );
    }

    if (slide.kind === "daily") {
      return (
        <div className="dailyFolderGrid">
          <article className="dailyPanel weatherPanel">
            <header>
              <span><CloudSun size={18} /> Weather</span>
              <small>LIVE</small>
            </header>
            {config.cities.slice(0, 3).map((city) => {
              const data = weather[`${city.name}-${city.country}`];
              return (
                <div className="dailyWeatherRow" key={`${city.name}-${city.country}`}>
                  <div>
                    <strong>{city.name}</strong>
                    <small>{data?.text || city.country}</small>
                  </div>
                  <b>{data ? `${data.temp}°` : "—"}</b>
                </div>
              );
            })}
          </article>

          <article className="dailyPanel marketPanel">
            <header>
              <span><TrendingUp size={18} /> Markets</span>
              <small>5 MIN</small>
            </header>
            {config.markets.slice(0, 5).map((item) => {
              const data = markets[item.symbol];
              return (
                <div className="dailyMarketRow" key={item.symbol}>
                  <div>
                    <strong>{item.symbol}</strong>
                    <small>{item.name}</small>
                  </div>
                  <b>{data?.value || "—"}</b>
                  <span className={data?.change?.startsWith("-") ? "negative" : "positive"}>
                    {data?.change || "—"}
                  </span>
                </div>
              );
            })}
          </article>

          <AppointmentSummary />
          <article className="dailyPanel dayStatusPanel">
            <header>
              <span><Clock3 size={18} /> System Time</span>
            </header>
            <strong>{now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</strong>
            <p>{date}</p>
            <div><MapPin size={15} /> Malta</div>
          </article>
        </div>
      );
    }

    if (slide.kind === "history") {
      return (
        <div className="systemFolderGrid">
          <Link href={slide.href}>
            <Archive size={23} />
            <span><strong>The History Archived</strong><small>Open the documentary production workspace</small></span>
            <ArrowUpRight size={17} />
          </Link>
        </div>
      );
    }

    return (
      <div className="systemFolderGrid">
        <button type="button" onClick={openNotes}>
          <NotebookPen size={23} />
          <span><strong>Notes</strong><small>Title, date, image and PDF</small></span>
          <ArrowUpRight size={17} />
        </button>
        <Link href="/appointments">
          <CalendarDays size={23} />
          <span><strong>Appointments</strong><small>Personal calendar and Telegram reminders</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <Link href="/yonetim">
          <Settings2 size={23} />
          <span><strong>Management</strong><small>Edit folders and links</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <Link href="/yonetim/agent">
          <Bot size={23} />
          <span><strong>Taurus Agent</strong><small>omeryigitler.com management assistant</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <a href="https://omeryigitler.com" target="_blank" rel="noreferrer">
          <Gauge size={23} />
          <span><strong>omeryigitler.com</strong><small>Open main portfolio</small></span>
          <ArrowUpRight size={17} />
        </a>
      </div>
    );
  }

  return (
    <>
    <main className={`centerOs taurusStartpage ${launched ? "is-launched" : ""} ${workspaceOpen ? "is-workspace" : ""}`}>
      <div className="centerOsGrid" />
      <div className="taurusScanlines" />
      <div className="centerOsGlow centerOsGlowOne" />
      <div className="centerOsGlow centerOsGlowTwo" />

      <div className="taurusSystemBar" aria-hidden={!launched}>
        <span className="taurusSystemState"><i /> SYS-V8: STARTPAGE ACTIVE</span>
        <b>TAURUS OS</b>
        <span>{now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
      </div>

      <section className="centerLogoDock">
        <button type="button" className="centerLogoButton" onClick={launchAndFocus} aria-label="Open Startpage">
          <span className="logoScanLine" />
          {logoMissing ? (
            <span className="centerLogoFallback">OY<span>.</span></span>
          ) : (
            <img src="/logo.png" alt="Ömer Yiğitler" onError={() => setLogoMissing(true)} />
          )}
        </button>
      </section>

      <section className="searchExpansion">
        <form className="centerSearchForm" onSubmit={submitSearch}>
          <Search size={21} />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="GLOBAL COMMAND..."
          />
          <div className="centerSearchActions">
            <button type="button" className="standbyButton" onClick={enterStandby} aria-label="Enter standby" title="Standby">
              <Power size={15} />
            </button>
            <button type="button" className="commandHintButton" onClick={launchAndFocus} aria-label="Focus search">
              <Command size={13} /> K <span>/</span>
            </button>
          </div>
        </form>
        <p className="centerGreeting"><Sparkles size={14} /><span>$</span> {greeting}</p>
        {query && (
          <div className="centerSearchResults">
            {results.length ? (
              results.map((item) => (
                <a href={item.url} key={`${item.group}-${item.name}`}>
                  <span className="taurusLinkIcon">
                    <img src={faviconUrl(item.url)} alt="" />
                  </span>
                  <span><strong>{item.name}</strong><small>{item.group}</small></span>
                  <ArrowUpRight size={15} />
                </a>
              ))
            ) : (
              <button type="submit"><Search size={16} /> Search Google for “{query}”</button>
            )}
          </div>
        )}
      </section>

      <section className="folderWorkspace" aria-hidden={!workspaceOpen} onWheel={handleWheel}>
        <div className={`folderFrame ${folderIsOpen ? "folder-is-open" : ""}`}>
          <button type="button" className="sideFolder sideFolderLeft" onClick={() => paginate(-1)}>
            <span className="folderTab" />
            <span className="folderModuleCode">MOD {String(leftIndex + 1).padStart(2, "0")}</span>
            <span className="sideFolderIcon"><LeftIcon size={31} /></span>
            <strong>{slides[leftIndex].title}</strong>
            <small>{slides[leftIndex].subtitle}</small>
          </button>

          <div className="activeFolderStage">
            <AnimatePresence initial={false} custom={direction} mode="wait">
              {folderIsOpen ? (
                <motion.article
                  key={`${currentSlide.id}-content`}
                  className="activeFolderCard folderContentView"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ type: "tween", duration: 0.72, ease: [0.25, 0.1, 0.25, 1] }}
                >
                  <header className="activeFolderHeader">
                    <div className="activeFolderMark"><CurrentIcon size={27} /></div>
                    <div>
                      <small>MODULE {String(normalizedIndex + 1).padStart(2, "0")} / ONLINE</small>
                      <h1>{currentSlide.title}</h1>
                      <p>{currentSlide.subtitle}</p>
                    </div>
                    <button type="button" className="closeFolderButton" onClick={() => setOpenFolderId(null)} aria-label="Close module">
                      <X size={20} />
                    </button>
                  </header>
                  <div className="activeFolderContent">{renderSlideContent(currentSlide)}</div>
                </motion.article>
              ) : (
                <motion.button
                  type="button"
                  key={`${currentSlide.id}-cover`}
                  className="centerFolderCover"
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ type: "tween", duration: 0.72, ease: [0.25, 0.1, 0.25, 1] }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.14}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60) paginate(1);
                    if (info.offset.x > 60) paginate(-1);
                  }}
                  onClick={() => {
                    if (currentSlide.kind === "agency") {
                      openAgency();
                      return;
                    }
                    if (currentSlide.kind === "history") {
                      window.location.href = currentSlide.href;
                      return;
                    }
                    setOpenFolderId(currentSlide.id);
                  }}
                >
                  <span className="folderTab" />
                  <span className="folderScanLine" />
                  <span className="folderModuleStatus"><i /> MODULE ONLINE</span>
                  <span className="centerFolderIcon"><CurrentIcon size={58} /></span>
                  <small>MODULE {String(normalizedIndex + 1).padStart(2, "0")}</small>
                  <h1>{currentSlide.title}</h1>
                  <p>{currentSlide.subtitle}</p>
                  <span className="folderEnter"><Link2 size={13} /> {currentSlide.kind === "history" ? "OPEN WORKSPACE" : "ENTER MODULE"}</span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <button type="button" className="sideFolder sideFolderRight" onClick={() => paginate(1)}>
            <span className="folderTab" />
            <span className="folderModuleCode">MOD {String(rightIndex + 1).padStart(2, "0")}</span>
            <span className="sideFolderIcon"><RightIcon size={31} /></span>
            <strong>{slides[rightIndex].title}</strong>
            <small>{slides[rightIndex].subtitle}</small>
          </button>

          <footer className="folderSliderFooter">
            <div className="folderDots">
              {slides.map((slide, index) => (
                <button
                  type="button"
                  key={slide.id}
                  className={index === normalizedIndex ? "active" : ""}
                  onClick={() => selectSlide(index)}
                  aria-label={`Go to ${slide.title} module`}
                />
              ))}
            </div>
          </footer>
        </div>
      </section>

      <NotesModal open={notesOpen} canEdit={canEdit} onClose={() => setNotesOpen(false)} />
      {agencySection && <AgencyWorkspace section={agencySection} onNavigate={openAgency} onClose={closeAgency} />}
    </main>
    <TaurusTicker visible={launched && !folderIsOpen && !notesOpen && !agencySection} />
    </>
  );
}
