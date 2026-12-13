// Kuponų ir akcijų pagalbinės funkcijos: būsenos, nuolaidos tekstas, datos.
import type { BadgeTone } from '#lib/labels';
import type { OpsPromoGroup, PromoConditionKind, PromoStatus } from '#lib/api/client';
import { formatDate, formatMoney } from '#lib/format';

export const PROMO_STATUS_OPTIONS: { value: '' | PromoStatus; label: string }[] = [
	{ value: '', label: 'Visi' },
	{ value: 'active', label: 'Galioja' },
	{ value: 'scheduled', label: 'Suplanuota' },
	{ value: 'expired', label: 'Pasibaigė' },
	{ value: 'disabled', label: 'Išjungta' },
	{ value: 'used_up', label: 'Išnaudota' }
];

export const PROMO_STATUS_TONE: Record<PromoStatus, BadgeTone> = {
	active: 'emerald',
	scheduled: 'sky',
	expired: 'slate',
	disabled: 'rose',
	used_up: 'amber'
};

export const CONDITION_KIND_LABELS: Record<PromoConditionKind, string> = {
	category: 'Kategorija',
	brand: 'Prekės ženklas',
	product_group: 'Kolekcija',
	product: 'Prekė',
	variant: 'Variantas',
	feature_value: 'Savybė'
};

export function discountLabel(p: { percent_off: number | null; amount_off_net_eur: string | null }): string {
	if (p.percent_off != null) return `−${p.percent_off} %`;
	if (p.amount_off_net_eur != null) return `−${formatMoney(p.amount_off_net_eur)} be PVM`;
	return '';
}

export function periodLabel(start: string, end: string): string {
	if (!start && !end) return 'Neribota';
	if (start && end) return `${formatDate(start)} – ${formatDate(end)}`;
	return start ? `nuo ${formatDate(start)}` : `iki ${formatDate(end)}`;
}

export function targetSummary(groups: OpsPromoGroup[]): string {
	const parts = groups
		.filter((g) => g.conditions.length)
		.map((g) => g.conditions.map((c) => `${c.kind_label || CONDITION_KIND_LABELS[c.kind]} ${c.label ?? ''}`.trim()).join(' IR '));
	if (!parts.length) return 'Visoms prekėms';
	return parts.length > 1 ? parts.map((p) => `(${p})`).join(' ARBA ') : parts[0];
}

/** ISO → `datetime-local` reikšmė vietos laiku. */
export function toLocalInput(iso: string): string {
	if (!iso) return '';
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** `datetime-local` → ISO (su laiko juosta) arba null. */
export function fromLocalInput(value: string): string | null {
	if (!value) return null;
	const d = new Date(value);
	return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Sveikasis skaičius arba tuščia (null); kitaip – undefined (neteisinga reikšmė). */
export function parseWhole(v: unknown): number | null | undefined {
	const s = String(v ?? '').trim();
	if (!s) return null;
	return /^-?\d+$/.test(s) ? Number.parseInt(s, 10) : undefined;
}

/**
 * `datetime-local` → ISO saugojimui. Nepakeista reikšmė grąžina originalą (išlaiko sekundes),
 * neegzistuojantis laikas (pavasario laikrodžio persukimas) → undefined.
 */
export function dateForSave(value: string, original?: string | null): string | null | undefined {
	if (!value) return null;
	if (original && toLocalInput(original) === value) return original;
	const iso = fromLocalInput(value);
	return iso && toLocalInput(iso) === value ? iso : undefined;
}

export function generateCouponCode(length = 8): string {
	const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
	const bytes = new Uint32Array(length);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export const inputClass =
	'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none';
