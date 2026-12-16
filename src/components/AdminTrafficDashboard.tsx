import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Clock,
  Download,
  Eye,
  Globe,
  Laptop,
  MousePointerClick,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Tablet,
  Trash2,
  Users,
} from 'lucide-react';
import { parseEventDate } from '../lib/dataService';
import {
  BlogPost,
  NewsletterSubscriber,
  TrafficEvent,
  TrafficEventType,
  Work,
  WorkWaitlistEntry,
} from '../types';

interface AdminTrafficDashboardProps {
  events: TrafficEvent[];
  works: Work[];
  posts: BlogPost[];
  subscribers: NewsletterSubscriber[];
  waitlist: WorkWaitlistEntry[];
  isCloudConnected: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onClearLogs: () => Promise<void>;
}

type RangeKey = '24h' | '7d' | '30d' | 'all';

const EVENT_LABELS: Record<TrafficEventType, string> = {
  pageview: 'Visualização',
  work_click: 'Abertura de Obra',
  sample_read: 'Leitura de Prévia',
  purchase_click: 'Clique Comprar/Reservar',
  newsletter_signup: 'Inscrição Newsletter',
  waitlist_signup: 'Aviso de Lançamento',
  social_click: 'Clique Rede Social',
};

const EVENT_COLOR_CLASSES: Record<TrafficEventType, string> = {
  pageview: 'text-[#E5E2DC]',
  work_click: 'text-[#93C5FD]',
  sample_read: 'text-[#FCD34D]',
  purchase_click: 'text-[#4ADE80]',
  newsletter_signup: 'text-[#F3A6AC]',
  waitlist_signup: 'text-[#FCA5A5]',
  social_click: 'text-[#C4B5FD]',
};

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  return m && d ? `${d}/${m}` : dateKey;
}

function formatEventTime(ev: TrafficEvent): string {
  const dt = parseEventDate(ev.createdAt, ev.dateKey);
  if (!dt) return ev.dateKey || '—';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRouteLabel(path: string, worksMap: Map<string, Work>): string {
  if (!path || path === '/') return 'Página Inicial (/)';
  if (path === '/lancamento') return 'Lançamento (/lancamento)';
  if (path === '/obras') return 'Catálogo de Obras (/obras)';
  if (path === '/diario') return 'Diário do Autor (/diario)';
  if (path.startsWith('/obra/')) {
    const slug = path.slice('/obra/'.length);
    const work = worksMap.get(slug);
    return work ? `Obra: ${work.title}` : path;
  }
  return path;
}

export function AdminTrafficDashboard({
  events,
  works,
  posts,
  subscribers,
  waitlist,
  isCloudConnected,
  refreshing,
  onRefresh,
  onClearLogs,
}: AdminTrafficDashboardProps) {
  const [range, setRange] = useState<RangeKey>('7d');
  const [eventFilter, setEventFilter] = useState<'all' | TrafficEventType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const worksMap = useMemo(() => {
    const map = new Map<string, Work>();
    works.forEach((w) => {
      map.set(w.slug, w);
      map.set(w.id, w);
    });
    return map;
  }, [works]);

  const now = useMemo(() => new Date(), [events]);
  const todayKey = useMemo(() => formatDateKey(now), [now]);

  // Filter events by selected time window
  const rangedEvents = useMemo(() => {
    if (range === 'all') return events;
    const cutoffMs =
      range === '24h'
        ? now.getTime() - 24 * 60 * 60 * 1000
        : range === '7d'
        ? now.getTime() - 7 * 24 * 60 * 60 * 1000
        : now.getTime() - 30 * 24 * 60 * 60 * 1000;

    return events.filter((ev) => {
      const dt = parseEventDate(ev.createdAt, ev.dateKey);
      if (!dt) return ev.dateKey === todayKey;
      return dt.getTime() >= cutoffMs;
    });
  }, [events, range, now, todayKey]);

  const pageviews = useMemo(
    () => rangedEvents.filter((ev) => ev.eventType === 'pageview'),
    [rangedEvents]
  );

  // Core KPI metrics
  const metrics = useMemo(() => {
    const uniqueVisitorsSet = new Set<string>();
    const visitorSessionsMap = new Map<string, Set<string>>();
    const sessionPagesCount = new Map<string, number>();

    let todayViews = 0;
    let workClicks = 0;
    let sampleReads = 0;
    let purchaseClicks = 0;
    let newsletterEvents = 0;
    let waitlistEvents = 0;
    let socialClicks = 0;

    rangedEvents.forEach((ev) => {
      uniqueVisitorsSet.add(ev.visitorId);
      if (!visitorSessionsMap.has(ev.visitorId)) {
        visitorSessionsMap.set(ev.visitorId, new Set());
      }
      visitorSessionsMap.get(ev.visitorId)?.add(ev.sessionId);

      if (ev.eventType === 'pageview') {
        if (ev.dateKey === todayKey) todayViews += 1;
        sessionPagesCount.set(
          ev.sessionId,
          (sessionPagesCount.get(ev.sessionId) || 0) + 1
        );
      } else if (ev.eventType === 'work_click') {
        workClicks += 1;
      } else if (ev.eventType === 'sample_read') {
        sampleReads += 1;
      } else if (ev.eventType === 'purchase_click') {
        purchaseClicks += 1;
      } else if (ev.eventType === 'newsletter_signup') {
        newsletterEvents += 1;
      } else if (ev.eventType === 'waitlist_signup') {
        waitlistEvents += 1;
      } else if (ev.eventType === 'social_click') {
        socialClicks += 1;
      }
    });

    const totalSessions = new Set(rangedEvents.map((e) => e.sessionId)).size;
    const totalVisitors = uniqueVisitorsSet.size;
    let returningVisitors = 0;
    visitorSessionsMap.forEach((sessSet) => {
      if (sessSet.size > 1) returningVisitors += 1;
    });
    const returningRate =
      totalVisitors > 0 ? Math.round((returningVisitors / totalVisitors) * 100) : 0;

    let singlePageSessions = 0;
    sessionPagesCount.forEach((cnt) => {
      if (cnt <= 1) singlePageSessions += 1;
    });
    const bounceRate =
      sessionPagesCount.size > 0
        ? Math.round((singlePageSessions / sessionPagesCount.size) * 100)
        : 0;
    const avgPagesPerSession =
      totalSessions > 0 ? (pageviews.length / totalSessions).toFixed(1) : '0.0';

    const purchaseCtr =
      pageviews.length > 0 ? ((purchaseClicks / pageviews.length) * 100).toFixed(1) : '0.0';

    const totalConversions = subscribers.length + waitlist.length;
    const conversionRate =
      totalVisitors > 0
        ? (((newsletterEvents + waitlistEvents) / totalVisitors) * 100).toFixed(1)
        : '0.0';

    return {
      totalPageviews: pageviews.length,
      todayViews,
      totalVisitors,
      returningRate,
      totalSessions,
      avgPagesPerSession,
      bounceRate,
      workClicks,
      sampleReads,
      purchaseClicks,
      purchaseCtr,
      socialClicks,
      totalConversions,
      conversionRate,
    };
  }, [rangedEvents, pageviews.length, todayKey, subscribers.length, waitlist.length]);

  // Daily or Hourly Trend Series for Main SVG Chart
  const trendSeries = useMemo(() => {
    if (range === '24h') {
      const buckets = Array.from({ length: 24 }, (_, hour) => ({
        key: `${String(hour).padStart(2, '0')}h`,
        label: `${String(hour).padStart(2, '0')}:00`,
        views: 0,
        visitors: new Set<string>(),
        actions: 0,
      }));
      rangedEvents.forEach((ev) => {
        const idx = Math.max(0, Math.min(23, Number(ev.hour) || 0));
        if (ev.eventType === 'pageview') buckets[idx].views += 1;
        else buckets[idx].actions += 1;
        buckets[idx].visitors.add(ev.visitorId);
      });
      return buckets.map((b) => ({
        label: b.label,
        shortLabel: b.key,
        views: b.views,
        visitors: b.visitors.size,
        actions: b.actions,
      }));
    }

    const daysCount = range === '7d' ? 7 : 30;
    const dayKeys: string[] = [];
    for (let i = daysCount - 1; i >= 0; i -= 1) {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - i);
      dayKeys.push(formatDateKey(dt));
    }

    const map = new Map<
      string,
      { views: number; visitors: Set<string>; actions: number }
    >();
    dayKeys.forEach((k) => map.set(k, { views: 0, visitors: new Set(), actions: 0 }));

    rangedEvents.forEach((ev) => {
      if (!ev.dateKey) return;
      if (!map.has(ev.dateKey)) {
        if (range === 'all') {
          map.set(ev.dateKey, { views: 0, visitors: new Set(), actions: 0 });
        } else {
          return;
        }
      }
      const bucket = map.get(ev.dateKey)!;
      if (ev.eventType === 'pageview') bucket.views += 1;
      else bucket.actions += 1;
      bucket.visitors.add(ev.visitorId);
    });

    const sortedKeys = Array.from(map.keys()).sort();
    const slicedKeys = range === 'all' ? sortedKeys.slice(-30) : sortedKeys;

    return slicedKeys.map((k) => {
      const b = map.get(k)!;
      return {
        label: formatShortDate(k),
        shortLabel: formatShortDate(k),
        views: b.views,
        visitors: b.visitors.size,
        actions: b.actions,
      };
    });
  }, [rangedEvents, range, now]);

  const maxTrendViews = useMemo(
    () => Math.max(1, ...trendSeries.map((d) => Math.max(d.views, d.visitors))),
    [trendSeries]
  );

  // Hourly Peak Distribution (00h..23h)
  const hourlyDistribution = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      label: `${String(h).padStart(2, '0')}h`,
      count: 0,
    }));
    rangedEvents.forEach((ev) => {
      const h = Math.max(0, Math.min(23, Number(ev.hour) || 0));
      hours[h].count += 1;
    });
    const maxCount = Math.max(1, ...hours.map((h) => h.count));
    const peakHour = hours.reduce(
      (best, cur) => (cur.count > best.count ? cur : best),
      hours[0]
    );
    return { hours, maxCount, peakHour };
  }, [rangedEvents]);

  // Traffic Sources & UTM Breakdown
  const sourcesBreakdown = useMemo(() => {
    const counts = new Map<string, { visits: number; visitors: Set<string> }>();
    const utmCounts = new Map<string, number>();

    pageviews.forEach((ev) => {
      const src = ev.referrer || 'Direto';
      if (!counts.has(src)) counts.set(src, { visits: 0, visitors: new Set() });
      const entry = counts.get(src)!;
      entry.visits += 1;
      entry.visitors.add(ev.visitorId);

      if (ev.utmSource) {
        utmCounts.set(ev.utmSource, (utmCounts.get(ev.utmSource) || 0) + 1);
      }
    });

    const total = Math.max(1, pageviews.length);
    const list = Array.from(counts.entries())
      .map(([source, data]) => ({
        source,
        visits: data.visits,
        uniqueVisitors: data.visitors.size,
        share: Math.round((data.visits / total) * 100),
      }))
      .sort((a, b) => b.visits - a.visits);

    const utms = Array.from(utmCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return { list, utms };
  }, [pageviews]);

  // Top Pages
  const topPages = useMemo(() => {
    const map = new Map<string, { views: number; visitors: Set<string> }>();
    pageviews.forEach((ev) => {
      const path = ev.path || '/';
      if (!map.has(path)) map.set(path, { views: 0, visitors: new Set() });
      const entry = map.get(path)!;
      entry.views += 1;
      entry.visitors.add(ev.visitorId);
    });
    const total = Math.max(1, pageviews.length);
    return Array.from(map.entries())
      .map(([path, data]) => ({
        path,
        label: formatRouteLabel(path, worksMap),
        views: data.views,
        uniqueVisitors: data.visitors.size,
        share: Math.round((data.views / total) * 100),
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 8);
  }, [pageviews, worksMap]);

  // Top Works Funnel
  const topWorks = useMemo(() => {
    const map = new Map<
      string,
      {
        slug: string;
        title: string;
        views: number;
        sampleReads: number;
        purchaseClicks: number;
        waitlistSignups: number;
      }
    >();

    const ensureWork = (slug: string) => {
      if (!map.has(slug)) {
        const w = worksMap.get(slug);
        map.set(slug, {
          slug,
          title: w?.title || slug,
          views: 0,
          sampleReads: 0,
          purchaseClicks: 0,
          waitlistSignups: 0,
        });
      }
      return map.get(slug)!;
    };

    works.forEach((w) => ensureWork(w.slug));

    rangedEvents.forEach((ev) => {
      if (!ev.workSlug || ev.workSlug === 'instagram' || ev.workSlug === 'threads') return;
      const entry = ensureWork(ev.workSlug);
      if (ev.eventType === 'pageview' || ev.eventType === 'work_click') entry.views += 1;
      else if (ev.eventType === 'sample_read') entry.sampleReads += 1;
      else if (ev.eventType === 'purchase_click') entry.purchaseClicks += 1;
      else if (ev.eventType === 'waitlist_signup') entry.waitlistSignups += 1;
    });

    return Array.from(map.values())
      .sort(
        (a, b) =>
          b.views + b.purchaseClicks * 2 - (a.views + a.purchaseClicks * 2)
      )
      .slice(0, 8);
  }, [rangedEvents, works, worksMap]);

  // Audience Devices / Browsers / OS / Languages
  const audienceBreakdown = useMemo(() => {
    const devices = { mobile: 0, desktop: 0, tablet: 0 };
    const browsers = new Map<string, number>();
    const osMap = new Map<string, number>();
    const locales = new Map<string, number>();

    const baseList = pageviews.length > 0 ? pageviews : rangedEvents;
    baseList.forEach((ev) => {
      if (ev.deviceType === 'mobile') devices.mobile += 1;
      else if (ev.deviceType === 'tablet') devices.tablet += 1;
      else devices.desktop += 1;

      browsers.set(ev.browser || 'Outro', (browsers.get(ev.browser || 'Outro') || 0) + 1);
      osMap.set(ev.os || 'Outro', (osMap.get(ev.os || 'Outro') || 0) + 1);
      locales.set(ev.locale || 'pt-BR', (locales.get(ev.locale || 'pt-BR') || 0) + 1);
    });

    const total = Math.max(1, baseList.length);
    const toSortedList = (m: Map<string, number>) =>
      Array.from(m.entries())
        .map(([name, count]) => ({
          name,
          count,
          pct: Math.round((count / total) * 100),
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

    return {
      total: baseList.length,
      devices: [
        {
          id: 'mobile',
          label: 'Celular',
          count: devices.mobile,
          pct: Math.round((devices.mobile / total) * 100),
          icon: Smartphone,
        },
        {
          id: 'desktop',
          label: 'Computador',
          count: devices.desktop,
          pct: Math.round((devices.desktop / total) * 100),
          icon: Laptop,
        },
        {
          id: 'tablet',
          label: 'Tablet',
          count: devices.tablet,
          pct: Math.round((devices.tablet / total) * 100),
          icon: Tablet,
        },
      ],
      browsers: toSortedList(browsers),
      osList: toSortedList(osMap),
      locales: toSortedList(locales),
    };
  }, [pageviews, rangedEvents]);

  // Filtered Live Feed
  const filteredActivity = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rangedEvents
      .filter((ev) => {
        if (eventFilter !== 'all' && ev.eventType !== eventFilter) return false;
        if (!q) return true;
        return (
          ev.path.toLowerCase().includes(q) ||
          ev.referrer.toLowerCase().includes(q) ||
          ev.browser.toLowerCase().includes(q) ||
          ev.os.toLowerCase().includes(q) ||
          ev.workSlug.toLowerCase().includes(q) ||
          EVENT_LABELS[ev.eventType].toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [rangedEvents, eventFilter, searchQuery]);

  const handleExportTrafficCsv = () => {
    const header = [
      'data_hora',
      'evento',
      'caminho',
      'obra',
      'origem',
      'utm_source',
      'dispositivo',
      'navegador',
      'sistema_operacional',
      'idioma',
      'resolucao',
    ];
    const rows = rangedEvents.map((ev) => [
      `"${formatEventTime(ev)}"`,
      `"${EVENT_LABELS[ev.eventType]}"`,
      `"${ev.path.replace(/"/g, '""')}"`,
      `"${ev.workSlug.replace(/"/g, '""')}"`,
      `"${ev.referrer.replace(/"/g, '""')}"`,
      `"${ev.utmSource.replace(/"/g, '""')}"`,
      `"${ev.deviceType}"`,
      `"${ev.browser}"`,
      `"${ev.os}"`,
      `"${ev.locale}"`,
      `"${ev.screenSize}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trafego-italo-belmonte-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#B5B2AA]">
            <span className="uppercase tracking-[0.18em] text-[#D4404A] font-semibold">
              Dashboard do Site
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isCloudConnected
                ? 'Sincronização em tempo real (Vercel + Firestore)'
                : 'Leitura local (conecte ao Firebase Nuvem para visão global)'}
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl text-[#F2EFE9]">
            Tráfego Completo &amp; Conversões
          </h2>
          <p className="mt-1 text-xs text-[#B5B2AA] font-mono-tabular">
            Catálogo ativo: {works.length} obras · {posts.length} artigos no Diário ·{' '}
            {subscribers.length} inscritos · {waitlist.length} avisos de lançamento
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Range Segmented Filter */}
          <div
            role="group"
            aria-label="Período do relatório"
            className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#050507] border border-[#222430]"
          >
            {(
              [
                { id: '24h', label: '24h' },
                { id: '7d', label: '7 dias' },
                { id: '30d', label: '30 dias' },
                { id: 'all', label: 'Tudo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setHoveredBarIdx(null);
                }}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  range === opt.id
                    ? 'bg-[#9E1B24] text-[#F2EFE9]'
                    : 'text-[#C8C4BC] hover:text-[#F2EFE9]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-[#E5E2DC] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportTrafficCsv}
            disabled={rangedEvents.length === 0}
            className="btn-obsidian inline-flex items-center gap-1.5 px-3.5 py-2 text-xs text-[#E5E2DC] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>

          {events.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#190D10] border border-[#3B1820] text-xs text-[#F87171] hover:bg-[#9E1B24] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          )}

          {confirmClear && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={clearing}
                onClick={() => {
                  setClearing(true);
                  void onClearLogs().finally(() => {
                    setClearing(false);
                    setConfirmClear(false);
                  });
                }}
                className="px-3 py-2 rounded-[10px] bg-[#9E1B24] text-xs font-medium text-[#F2EFE9] cursor-pointer whitespace-nowrap"
              >
                {clearing ? 'Limpando...' : 'Confirmar limpeza'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="btn-obsidian px-3 py-2 text-xs text-[#C8C4BC] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 6 Core KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#B5B2AA]">
            <span>Visualizações</span>
            <Eye className="w-4 h-4 text-[#D4404A]" />
          </div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
            {metrics.totalPageviews.toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-[#9A978F] font-mono-tabular">
            Hoje: {metrics.todayViews} acessos
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#B5B2AA]">
            <span>Visitantes Únicos</span>
            <Users className="w-4 h-4 text-[#D4404A]" />
          </div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
            {metrics.totalVisitors.toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-[#9A978F] font-mono-tabular">
            Retorno: {metrics.returningRate}%
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#B5B2AA]">
            <span>Sessões</span>
            <Activity className="w-4 h-4 text-[#D4404A]" />
          </div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
            {metrics.totalSessions.toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-[#9A978F] font-mono-tabular">
            {metrics.avgPagesPerSession} págs/sessão · Rej: {metrics.bounceRate}%
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#B5B2AA]">
            <span>Leituras &amp; Obras</span>
            <BookOpen className="w-4 h-4 text-[#D4404A]" />
          </div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
            {(metrics.workClicks + metrics.sampleReads).toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-[#9A978F] font-mono-tabular">
            Prévias lidas: {metrics.sampleReads}
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#B5B2AA]">
            <span>Cliques Comprar</span>
            <ShoppingBag className="w-4 h-4 text-[#4ADE80]" />
          </div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
            {metrics.purchaseClicks.toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-[#9A978F] font-mono-tabular">
            CTR de saída: {metrics.purchaseCtr}%
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#B5B2AA]">
            <span>Leads Captados</span>
            <MousePointerClick className="w-4 h-4 text-[#D4404A]" />
          </div>
          <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F2EFE9]">
            {metrics.totalConversions.toLocaleString('pt-BR')}
          </p>
          <p className="text-[11px] text-[#9A978F] font-mono-tabular">
            Taxa no período: {metrics.conversionRate}% · Redes: {metrics.socialClicks}
          </p>
        </div>
      </div>

      {/* Charts Row: Daily Trend + Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Daily/Hourly Trend Chart */}
        <div className="lg:col-span-8 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl text-[#F2EFE9] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#D4404A]" />
                <span>Evolução de Tráfego</span>
              </h3>
              <p className="text-xs text-[#9A978F]">
                Passe o cursor sobre as barras para ver visualizações, visitantes únicos e interações.
              </p>
            </div>

            <div className="flex items-center gap-4 text-[11px] text-[#C8C4BC]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#9E1B24]" />
                Visualizações
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#D6D3CD]" />
                Visitantes únicos
              </span>
            </div>
          </div>

          {/* Interactive SVG + Bar Chart */}
          <div className="relative pt-8">
            {hoveredBarIdx !== null && trendSeries[hoveredBarIdx] && (
              <div className="absolute top-0 right-0 px-3 py-1.5 rounded-lg bg-[#14151D] border border-[#2B2D3A] text-xs font-mono-tabular text-[#F2EFE9] flex items-center gap-3 z-10">
                <span className="text-[#D4404A] font-semibold">
                  {trendSeries[hoveredBarIdx].label}
                </span>
                <span>{trendSeries[hoveredBarIdx].views} views</span>
                <span className="text-[#B5B2AA]">
                  {trendSeries[hoveredBarIdx].visitors} únicos
                </span>
                <span className="text-[#4ADE80]">
                  {trendSeries[hoveredBarIdx].actions} ações
                </span>
              </div>
            )}

            <div className="h-52 flex items-end gap-1 sm:gap-1.5 pt-4 border-b border-[#1A1B22] pb-2">
              {trendSeries.map((item, idx) => {
                const viewHeightPct = Math.round((item.views / maxTrendViews) * 100);
                const visitorHeightPct = Math.round((item.visitors / maxTrendViews) * 100);
                const isHovered = hoveredBarIdx === idx;
                return (
                  <div
                    key={`${item.shortLabel}-${idx}`}
                    onMouseEnter={() => setHoveredBarIdx(idx)}
                    onMouseLeave={() => setHoveredBarIdx(null)}
                    className={`flex-1 h-full flex flex-col justify-end items-center gap-1 group cursor-pointer rounded-t px-0.5 transition-colors ${
                      isHovered ? 'bg-[#13141C]' : ''
                    }`}
                  >
                    <div className="w-full h-full flex items-end justify-center gap-0.5">
                      <div
                        style={{ height: `${Math.max(item.views > 0 ? 6 : 2, viewHeightPct)}%` }}
                        className={`w-full max-w-[14px] rounded-t-[3px] transition-all ${
                          item.views > 0
                            ? 'bg-[#9E1B24] group-hover:bg-[#D4404A]'
                            : 'bg-[#181922]'
                        }`}
                      />
                      <div
                        style={{
                          height: `${Math.max(item.visitors > 0 ? 6 : 2, visitorHeightPct)}%`,
                        }}
                        className={`w-full max-w-[8px] rounded-t-[3px] transition-all ${
                          item.visitors > 0 ? 'bg-[#D6D3CD]' : 'bg-[#14151C]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tabular text-[#8E8B83]">
              <span>{trendSeries[0]?.shortLabel}</span>
              <span>{trendSeries[Math.floor(trendSeries.length / 2)]?.shortLabel}</span>
              <span>{trendSeries[trendSeries.length - 1]?.shortLabel}</span>
            </div>
          </div>
        </div>

        {/* Peak Reading Hours (00h–23h) */}
        <div className="lg:col-span-4 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display text-xl text-[#F2EFE9] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D4404A]" />
              <span>Horários de Pico (24h)</span>
            </h3>
            <p className="text-xs text-[#9A978F] mt-1">
              Horário com maior atividade:{' '}
              <span className="text-[#F2EFE9] font-mono-tabular font-semibold">
                {hourlyDistribution.peakHour.label}
              </span>{' '}
              ({hourlyDistribution.peakHour.count} eventos)
            </p>
          </div>

          <div className="h-44 flex items-end gap-1 pt-4 border-b border-[#1A1B22] pb-2">
            {hourlyDistribution.hours.map((h) => {
              const pct = Math.round((h.count / hourlyDistribution.maxCount) * 100);
              const isPeak =
                h.count > 0 && h.hour === hourlyDistribution.peakHour.hour;
              return (
                <div
                  key={h.hour}
                  title={`${h.label}: ${h.count} eventos`}
                  className="flex-1 h-full flex items-end justify-center"
                >
                  <div
                    style={{ height: `${Math.max(h.count > 0 ? 8 : 3, pct)}%` }}
                    className={`w-full rounded-t-[2px] transition-colors ${
                      isPeak
                        ? 'bg-[#D4404A]'
                        : h.count > 0
                        ? 'bg-[#5A1820] hover:bg-[#9E1B24]'
                        : 'bg-[#161720]'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#8E8B83]">
            <span>00h</span>
            <span>06h</span>
            <span>12h</span>
            <span>18h</span>
            <span>23h</span>
          </div>
        </div>
      </div>

      {/* Second Row: Top Pages, Traffic Sources & Top Works Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Pages */}
        <div className="lg:col-span-5 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-[#F2EFE9]">
              Páginas Mais Visitadas
            </h3>
            <span className="text-xs text-[#9A978F] font-mono-tabular">
              {topPages.length} rotas
            </span>
          </div>

          {topPages.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#9A978F]">
              Navegue pelo site público ou aguarde os primeiros acessos para popular as rotas.
            </p>
          ) : (
            <div className="divide-y divide-[#161820]">
              {topPages.map((pg) => (
                <div key={pg.path} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm text-[#F2EFE9] font-medium truncate">
                      {pg.label}
                    </p>
                    <p className="text-[11px] text-[#8E8B83] font-mono-tabular truncate">
                      {pg.path} · {pg.uniqueVisitors} visitantes
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono-tabular">
                    <p className="text-sm font-semibold text-[#F2EFE9]">{pg.views}</p>
                    <p className="text-[11px] text-[#D4404A]">{pg.share}%</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Traffic Sources & UTMs */}
        <div className="lg:col-span-3 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-[#F2EFE9] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#D4404A]" />
              <span>Origens do Tráfego</span>
            </h3>
          </div>

          {sourcesBreakdown.list.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#9A978F]">
              Sem origens registradas neste período.
            </p>
          ) : (
            <div className="space-y-3">
              {sourcesBreakdown.list.map((src) => (
                <div key={src.source} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#E5E2DC] font-medium truncate">{src.source}</span>
                    <span className="font-mono-tabular text-[#B5B2AA]">
                      {src.visits} ({src.share}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded bg-[#15161F] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, src.share)}%` }}
                      className="h-full bg-[#9E1B24]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {sourcesBreakdown.utms.length > 0 && (
            <div className="pt-3 border-t border-[#161820] space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-[#9A978F]">
                Campanhas UTM
              </p>
              <div className="space-y-1 text-xs font-mono-tabular">
                {sourcesBreakdown.utms.map((u) => (
                  <div key={u.tag} className="flex justify-between text-[#D6D3CD]">
                    <span className="truncate">{u.tag}</span>
                    <span>{u.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Devices, Browsers, OS & Locales */}
        <div className="lg:col-span-4 rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-5">
          <h3 className="font-display text-xl text-[#F2EFE9]">
            Dispositivos &amp; Tecnologia
          </h3>

          <div className="grid grid-cols-3 gap-2.5">
            {audienceBreakdown.devices.map((dev) => {
              const Icon = dev.icon;
              return (
                <div
                  key={dev.id}
                  className="p-3 rounded-lg bg-[#050507] border border-[#1A1B22] text-center space-y-1"
                >
                  <Icon className="w-4 h-4 text-[#D4404A] mx-auto" />
                  <p className="text-[11px] text-[#B5B2AA]">{dev.label}</p>
                  <p className="font-mono-tabular text-base font-semibold text-[#F2EFE9]">
                    {dev.pct}%
                  </p>
                  <p className="font-mono-tabular text-[10px] text-[#8E8B83]">
                    {dev.count}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#161820] text-xs">
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-[#9A978F]">
                Navegadores
              </p>
              {audienceBreakdown.browsers.length === 0 ? (
                <p className="text-[#8E8B83]">—</p>
              ) : (
                audienceBreakdown.browsers.map((b) => (
                  <div key={b.name} className="flex justify-between text-[#D6D3CD] font-mono-tabular">
                    <span className="truncate font-sans">{b.name}</span>
                    <span>{b.pct}%</span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-[#9A978F]">
                Sistemas / Idioma
              </p>
              {audienceBreakdown.osList.length === 0 ? (
                <p className="text-[#8E8B83]">—</p>
              ) : (
                audienceBreakdown.osList.map((o) => (
                  <div key={o.name} className="flex justify-between text-[#D6D3CD] font-mono-tabular">
                    <span className="truncate font-sans">{o.name}</span>
                    <span>{o.pct}%</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Works Conversion Funnel Table */}
      <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl text-[#F2EFE9]">
              Desempenho por Obra
            </h3>
            <p className="text-xs text-[#9A978F]">
              Interesse, leitura de prévia gratuita e cliques de compra ou aviso de lançamento por título.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#1A1B22]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#08090D] border-b border-[#1A1B22] text-[#B5B2AA]">
              <tr>
                <th className="py-3 px-4 font-medium">Obra</th>
                <th className="py-3 px-4 font-medium text-right">Acessos / Cliques</th>
                <th className="py-3 px-4 font-medium text-right">Prévias Lidas</th>
                <th className="py-3 px-4 font-medium text-right">Cliques Compra/Reserva</th>
                <th className="py-3 px-4 font-medium text-right">Pedidos de Aviso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15161D] font-mono-tabular">
              {topWorks.map((wk) => (
                <tr key={wk.slug} className="hover:bg-[#101118] transition-colors">
                  <td className="py-2.5 px-4 font-sans font-medium text-[#F2EFE9]">
                    {wk.title}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[#E5E2DC]">{wk.views}</td>
                  <td className="py-2.5 px-4 text-right text-[#FCD34D]">{wk.sampleReads}</td>
                  <td className="py-2.5 px-4 text-right text-[#4ADE80]">{wk.purchaseClicks}</td>
                  <td className="py-2.5 px-4 text-right text-[#F3A6AC]">{wk.waitlistSignups}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="rounded-xl border border-[#1E2029] bg-[#0B0C10] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl text-[#F2EFE9]">
              Registro de Atividade em Tempo Real ({filteredActivity.length})
            </h3>
            <p className="text-xs text-[#9A978F]">
              Últimos eventos de navegação e conversão capturados sem exposição de dados pessoais (LGPD).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={eventFilter}
              onChange={(e) =>
                setEventFilter(e.target.value as 'all' | TrafficEventType)
              }
              aria-label="Filtrar por tipo de evento"
              className="h-9 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9]"
            >
              <option value="all">Todos os eventos</option>
              <option value="pageview">Visualizações</option>
              <option value="work_click">Abertura de Obras</option>
              <option value="sample_read">Leitura de Prévia</option>
              <option value="purchase_click">Cliques Comprar/Reservar</option>
              <option value="newsletter_signup">Newsletter</option>
              <option value="waitlist_signup">Avisos de Lançamento</option>
              <option value="social_click">Redes Sociais</option>
            </select>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar rota, origem ou navegador..."
              className="h-9 px-3 rounded-[10px] bg-[#050507] border border-[#262832] text-xs text-[#F2EFE9] w-56"
            />
          </div>
        </div>

        {filteredActivity.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#9A978F]">
            Nenhum evento de tráfego registrado para este filtro ainda.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#1A1B22]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#08090D] border-b border-[#1A1B22] text-[#B5B2AA]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Data/Hora</th>
                  <th className="py-2.5 px-3 font-medium">Evento</th>
                  <th className="py-2.5 px-3 font-medium">Página / Obra</th>
                  <th className="py-2.5 px-3 font-medium">Origem</th>
                  <th className="py-2.5 px-3 font-medium">Dispositivo / Navegador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#15161D]">
                {filteredActivity.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#101118] transition-colors">
                    <td className="py-2.5 px-3 font-mono-tabular text-[#B5B2AA] whitespace-nowrap">
                      {formatEventTime(ev)}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-medium whitespace-nowrap ${
                        EVENT_COLOR_CLASSES[ev.eventType] || 'text-[#E5E2DC]'
                      }`}
                    >
                      {EVENT_LABELS[ev.eventType] || ev.eventType}
                    </td>
                    <td className="py-2.5 px-3 text-[#F2EFE9] max-w-[240px] truncate">
                      {ev.workSlug && ev.eventType !== 'pageview'
                        ? `${worksMap.get(ev.workSlug)?.title || ev.workSlug} (${ev.path})`
                        : ev.path}
                    </td>
                    <td className="py-2.5 px-3 text-[#C8C4BC] whitespace-nowrap">
                      {ev.referrer || 'Direto'}
                      {ev.utmSource ? ` · ${ev.utmSource}` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-[#B5B2AA] whitespace-nowrap font-mono-tabular">
                      {ev.deviceType} · {ev.os} · {ev.browser}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
