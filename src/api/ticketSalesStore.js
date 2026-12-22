export const BOOKING_CHANNELS = ['Counter POS', 'BookMyShow', 'District'];

const FALLBACK_SAMPLE_MOVIES = [
  'Mayan',
  'Ramayana Chap -1',
  'Athimanoharam',
  'O.M Operation Mole',
  'Cosmic Samson'
];

export function getSaleTicketCount(sale) {
  if (!sale) return 0;
  return Number(sale.ticketCount ?? sale.seats?.length ?? 0);
}

/**
 * Generate realistic multi-channel sample ticket sales across BookMyShow, District, and Counter POS.
 * Uses `ticketCount` with `seats: []` so interactive seat maps in Counter POS stay unblocked for real bookings.
 */
export function buildSampleTicketSales({
  theatreName = 'Theatre',
  screens = [],
  shows = [],
  moviesSummary = []
} = {}) {
  const configuredTitles = (moviesSummary || [])
    .map((m) => m.title)
    .filter(Boolean);
  const movieTitles = configuredTitles.length > 0 ? configuredTitles : FALLBACK_SAMPLE_MOVIES;

  const s1 = screens[0]?.name || 'Screen 1';
  const s2 = screens[1]?.name || s1;
  const show1 = shows[0] ? `${shows[0].label} (${shows[0].time})` : 'Evening Show (6:15 PM)';
  const show2 = shows[1] ? `${shows[1].label} (${shows[1].time})` : 'Second Show (9:30 PM)';
  const now = Date.now();

  const pickMovie = (idx) => movieTitles[idx % movieTitles.length];

  return [
    {
      id: 'BMS-84210',
      theatreName,
      screenName: s1,
      showId: shows[0]?.id || 'sample-bms-1',
      showLabel: show1,
      movieTitle: pickMovie(0),
      seats: [],
      ticketCount: 185,
      concessions: [],
      ticketsTotal: 51800,
      concessionsTotal: 4200,
      total: 56000,
      bookingChannel: 'BookMyShow',
      paymentMethod: 'UPI / QR',
      customerName: 'BookMyShow Batch',
      customerPhone: '',
      cashierEmail: 'sync@bookmyshow.com',
      issuedAt: new Date(now - 25 * 60 * 1000).toISOString(),
      isSample: true
    },
    {
      id: 'DST-39104',
      theatreName,
      screenName: s2,
      showId: shows[1]?.id || 'sample-dst-1',
      showLabel: show2,
      movieTitle: pickMovie(1),
      seats: [],
      ticketCount: 92,
      concessions: [],
      ticketsTotal: 25760,
      concessionsTotal: 1840,
      total: 27600,
      bookingChannel: 'District',
      paymentMethod: 'Card',
      customerName: 'District App Batch',
      customerPhone: '',
      cashierEmail: 'sync@district.in',
      issuedAt: new Date(now - 55 * 60 * 1000).toISOString(),
      isSample: true
    },
    {
      id: 'POS-10482',
      theatreName,
      screenName: s1,
      showId: shows[0]?.id || 'sample-pos-1',
      showLabel: show1,
      movieTitle: pickMovie(2),
      seats: [],
      ticketCount: 118,
      concessions: [],
      ticketsTotal: 29500,
      concessionsTotal: 6400,
      total: 35900,
      bookingChannel: 'Counter POS',
      paymentMethod: 'Cash',
      customerName: 'Box Office Counter',
      customerPhone: '',
      cashierEmail: 'counter@zead.io',
      issuedAt: new Date(now - 95 * 60 * 1000).toISOString(),
      isSample: true
    },
    {
      id: 'BMS-84179',
      theatreName,
      screenName: s2,
      showId: shows[1]?.id || 'sample-bms-2',
      showLabel: show2,
      movieTitle: pickMovie(3),
      seats: [],
      ticketCount: 146,
      concessions: [],
      ticketsTotal: 40880,
      concessionsTotal: 3120,
      total: 44000,
      bookingChannel: 'BookMyShow',
      paymentMethod: 'Card',
      customerName: 'BookMyShow Batch',
      customerPhone: '',
      cashierEmail: 'sync@bookmyshow.com',
      issuedAt: new Date(now - 140 * 60 * 1000).toISOString(),
      isSample: true
    },
    {
      id: 'DST-39081',
      theatreName,
      screenName: s1,
      showId: shows[0]?.id || 'sample-dst-2',
      showLabel: show1,
      movieTitle: pickMovie(4),
      seats: [],
      ticketCount: 74,
      concessions: [],
      ticketsTotal: 20720,
      concessionsTotal: 1480,
      total: 22200,
      bookingChannel: 'District',
      paymentMethod: 'UPI / QR',
      customerName: 'District App Batch',
      customerPhone: '',
      cashierEmail: 'sync@district.in',
      issuedAt: new Date(now - 210 * 60 * 1000).toISOString(),
      isSample: true
    }
  ];
}

export function readPosSales(storageKey, sampleContext = null) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage read issues
  }

  const seeded = buildSampleTicketSales(sampleContext || {});
  try {
    localStorage.setItem(storageKey, JSON.stringify(seeded));
  } catch {
    // ignore storage write issues
  }
  return seeded;
}

export function clearPosSales(storageKey) {
  try {
    localStorage.setItem(storageKey, JSON.stringify([]));
  } catch {
    // ignore
  }
  return [];
}
