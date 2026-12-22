// Nuomos admino pagalbinės funkcijos: parduotuvė, datos (Vilniaus laiku), būsenos.
import { fetchShops, type OpsShop } from '#lib/api/client';
import type { BadgeTone } from '#lib/labels';

type LabelDef = { label: string; tone: BadgeTone };

export const BOOKING_STATUS: Record<string, LabelDef> = {
	pending: { label: 'Laukia apmokėjimo', tone: 'amber' },
	confirmed: { label: 'Patvirtinta', tone: 'sky' },
	picked_up: { label: 'Atsiimta', tone: 'violet' },
	returned: { label: 'Grąžinta', tone: 'emerald' },
	cancelled: { label: 'Atšaukta', tone: 'slate' }
};

export const BOOKING_BAR: Record<string, string> = {
	pending: 'bg-amber-100 text-amber-900 ring-amber-300',
	confirmed: 'bg-sky-100 text-sky-900 ring-sky-300',
	picked_up: 'bg-violet-100 text-violet-900 ring-violet-300',
	returned: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
	cancelled: 'bg-slate-100 text-slate-500 ring-slate-200'
};

export const UNIT_STATUS: Record<string, LabelDef> = {
	active: { label: 'Nuomojamas', tone: 'emerald' },
	maintenance: { label: 'Remontas', tone: 'amber' },
	retired: { label: 'Nurašytas', tone: 'slate' }
};

export const DEPOSIT_STATUS: Record<string, LabelDef> = {
	pending: { label: 'Negautas', tone: 'amber' },
	held: { label: 'Gautas', tone: 'sky' },
	returned: { label: 'Grąžintas', tone: 'emerald' },
	retained: { label: 'Išskaičiuota', tone: 'rose' }
};

export const WEEKDAYS = ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Šš', 'Sk'];

const TZ = 'Europe/Vilnius';

export function today(): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

/** Dabartinis Vilniaus laikas „YYYY-MM-DDTHH:MM“ – palyginimui su BE ISO eilutėmis. */
export function nowLocal(): string {
	return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(new Date()).replace(' ', 'T');
}

/** BE grąžina ISO su parduotuvės laiko juostos poslinkiu – data ir laikas imami tiesiai iš eilutės. */
export function fmt(iso: string | null | undefined): string {
	return iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : '—';
}

export function toInput(iso: string | null | undefined): string {
	return iso ? iso.slice(0, 16) : '';
}

export function fmtStamp(iso: string | null | undefined): string {
	if (!iso) return '—';
	return new Date(iso).toLocaleString('lt-LT', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' });
}

export function money(value: string | number | null | undefined): string {
	return `${Number(value || 0).toFixed(2).replace('.', ',')} €`;
}

export function addDays(date: string, days: number): string {
	const d = new Date(`${date}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
	return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** 0 = pirmadienis */
export function weekday(date: string): number {
	return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function mondayOf(date: string): string {
	return addDays(date, -weekday(date));
}

/** Pozicija dienomis nuo `from` (pvz. 1.5 = antra diena, 12:00). */
export function dayOffset(iso: string, from: string): number {
	const [h, m] = iso.slice(11, 16).split(':').map(Number);
	return daysBetween(from, iso.slice(0, 10)) + (h * 60 + m) / 1440;
}

const SHOP_KEY = 'rentals.shop';

export async function loadRentalShops(): Promise<{ shops: OpsShop[]; selected: number | null }> {
	const shops = (await fetchShops()).filter((s) => s.id !== null);
	const saved = Number(typeof localStorage !== 'undefined' ? localStorage.getItem(SHOP_KEY) : '');
	const selected =
		shops.find((s) => s.id === saved)?.id ??
		shops.find((s) => s.code === 'baltijos_zvynas_lt')?.id ??
		shops[0]?.id ??
		null;
	return { shops, selected };
}

export function rememberShop(id: number | null) {
	if (id !== null && typeof localStorage !== 'undefined') localStorage.setItem(SHOP_KEY, String(id));
}

export function errorText(error: unknown, fallback = 'Nepavyko'): string {
	return error instanceof Error ? error.message : fallback;
}
