import type { OpsAuditEvent } from '#lib/api/client';
import { formatDate, formatMoney } from '#lib/format';
import {
	DELIVERY_STATUS,
	FULFILLMENT_PART_STATUS,
	fulfillmentRouteLabel,
	shippingMethodLabel
} from '#lib/labels';

const HIDDEN = new Set([
	'part_id',
	'carrier_shipment_id',
	'uuid',
	'order_uuid',
	'session_uuid',
	'refund_uuid',
	'at',
	'ok',
	'outbound_id',
	'variant_id',
	'order_line_id',
	'user',
	'user_address_id',
	'pickup_point_id',
	'restock_warehouse_id',
	'discount_id',
	'surcharge_id',
	'status'
]);

const PAYMENT_STATUS: Record<string, string> = {
	PAID: 'Apmokėta',
	PENDING: 'Laukiama apmokėjimo',
	ABANDONED: 'Klientas nutraukė',
	VOIDED: 'Anuliuota',
	FAILED: 'Nepavyko',
	REFUNDED: 'Grąžinta',
	PARTIALLY_REFUNDED: 'Grąžinta dalis',
	SUCCESSFUL: 'Grąžinta',
	REJECTED: 'Atmesta'
};

const EMAIL_TEMPLATE: Record<string, string> = {
	order_shipped: 'Laiškas „Išsiųsta“',
	order_arrived: 'Laiškas „Pristatyta / laukia paštomate“',
	order_delayed: 'Laiškas „Vėluoja“',
	order_confirmation: 'Užsakymo patvirtinimo laiškas'
};

const KEY_LABEL: Record<string, string> = {
	reason: 'Priežastis',
	description: 'Aprašymas',
	supplier_reference: 'Tiekėjo užsakymo nr.',
	expected_date: 'Laukiama data',
	tracking_number: 'Sekimo nr.',
	provider_name: 'Bankas',
	sender_iban: 'Mokėtojo sąskaita',
	product_name: 'Prekė',
	code: 'Kodas',
	city: 'Miestas',
	country_code: 'Šalis',
	method: 'Būdas',
	direction: 'Kryptis',
	kind: 'Tipas',
	return_id: 'Grąžinimas',
	refund_status: 'Grąžinimo būsena',
	session_status: 'Sesijos būsena',
	provider: 'Mokėjimo būdas',
	name: 'Pavadinimas'
};

const FIELD_LABEL: Record<string, string> = {
	shipping_method: 'pristatymo būdas',
	tracking_number: 'sekimo nr.',
	carrier_shipment_id: 'vežėjo siuntos nr.',
	status: 'būsena',
	kind: 'tipas',
	notes: 'pastabos',
	supplier_reference: 'tiekėjo užsakymo nr.',
	supplier_notes: 'tiekėjo pastabos',
	supplier_reservation_status: 'rezervacijos būsena',
	expected_date: 'laukiama data',
	pickup_point: 'paštomatas',
	address: 'adresas'
};

const SHIPMENT_KIND: Record<string, string> = {
	outbound: 'Siunta klientui',
	return: 'Grąžinimas siuntėjui'
};

const DISCOUNT_KIND: Record<string, string> = {
	coupon: 'Nuolaida: kuponas',
	promo: 'Nuolaida: akcija',
	manual: 'Nuolaida: rankinė'
};

const MONEY_LABEL: Record<string, string> = {
	amount_gross: 'Suma',
	gross: 'Suma',
	total_gross: 'Užsakymo suma',
	balance_due: 'Likutis',
	shipping_gross: 'Pristatymo kaina',
	price_delta_gross: 'Kainos pokytis'
};

function partStatus(v: unknown): string {
	const s = String(v ?? '');
	return FULFILLMENT_PART_STATUS[s]?.label ?? DELIVERY_STATUS[s]?.label ?? s;
}

function qtyTotal(v: unknown): number | null {
	if (Array.isArray(v)) {
		return v.reduce((sum, x) => sum + (Number((x as { qty?: number })?.qty ?? 1) || 0), 0);
	}
	if (v && typeof v === 'object') {
		return Object.values(v as Record<string, unknown>).reduce<number>(
			(sum, x) => sum + (Number(x) || 0),
			0
		);
	}
	return null;
}

function primitive(v: unknown): string | null {
	if (v === null || v === undefined || v === '') return null;
	if (typeof v === 'boolean') return v ? 'taip' : 'ne';
	if (typeof v === 'string' || typeof v === 'number') return String(v);
	if (Array.isArray(v) && v.every((x) => typeof x === 'string' || typeof x === 'number')) {
		return v.length ? v.join(', ') : null;
	}
	return null;
}

/** Žmogui suprantamos įvykio detalės (be techninių ID). */
export function eventDetails(event: OpsAuditEvent, currency = 'EUR'): string[] {
	const p = (event.payload ?? {}) as Record<string, unknown>;
	const out: string[] = [];
	const used = new Set<string>();
	const take = (...keys: string[]) => keys.forEach((k) => used.add(k));

	if (p.from !== undefined || p.to !== undefined) {
		const label = event.name === 'part_route_changed' ? fulfillmentRouteLabel : partStatus;
		const to = p.to ? label(String(p.to)) : '';
		const from = p.from ? label(String(p.from)) : '';
		if (to && from && to !== from) out.push(`${from} → ${to}`);
		else if (to || from) out.push(`Būsena: ${to || from}`);
		take('from', 'to');
	}
	if (p.old_qty !== undefined || p.new_qty !== undefined) {
		out.push(`Kiekis: ${p.old_qty ?? '—'} → ${p.new_qty ?? '—'} vnt.`);
		take('old_qty', 'new_qty');
	}
	if (p.qty !== undefined) {
		out.push(`Kiekis: ${p.qty} vnt.`);
		take('qty');
	}
	for (const key of ['lines', 'allocated_qty', 'released_qty', 'unallocated_lines']) {
		if (p[key] === undefined) continue;
		const n = typeof p[key] === 'number' ? (p[key] as number) : qtyTotal(p[key]);
		if (n !== null) {
			const label =
				key === 'released_qty'
					? 'Atlaisvinta'
					: key === 'unallocated_lines'
						? 'Nerezervuota'
						: key === 'allocated_qty'
							? 'Rezervuota'
							: 'Prekių';
			out.push(`${label}: ${n} vnt.`);
		}
		take(key);
	}
	if (p.shipment_id) {
		out.push(`Siunta S${p.shipment_id}`);
		take('shipment_id');
	}
	if (p.new_shipment_id) {
		out.push(`Nauja siunta S${p.new_shipment_id}`);
		take('new_shipment_id');
	}
	if (p.carrier_code || p.shipping_method) {
		const carrier = String(p.carrier_code ?? '').toUpperCase();
		const method = p.shipping_method ? shippingMethodLabel(String(p.shipping_method)) : '';
		out.push(`Pristatymas: ${method || carrier}`);
		take('carrier_code', 'shipping_method');
	}
	if (p.old_shipping_method) {
		out.push(`Buvęs pristatymas: ${shippingMethodLabel(String(p.old_shipping_method))}`);
		take('old_shipping_method');
	}
	if (p.route) {
		out.push(`Siuntimas: ${fulfillmentRouteLabel(String(p.route))}`);
		take('route');
	}
	if (p.warehouse_code) {
		out.push(`Sandėlis: ${p.warehouse_code}`);
		take('warehouse_code');
	}
	if (p.payment_status) {
		const s = String(p.payment_status).toUpperCase();
		out.push(`Mokėjimo būsena: ${PAYMENT_STATUS[s] ?? s}`);
		take('payment_status');
	}
	if (p.template) {
		const t = String(p.template);
		out.push(`${EMAIL_TEMPLATE[t] ?? t}${p.ok === false ? ' – neišsiųstas' : ' išsiųstas'}`);
		take('template');
	}
	if (p.eta_date) {
		out.push(`Nauja numatoma data: ${formatDate(String(p.eta_date))}`);
		take('eta_date');
	}
	if (p.merged_order_ids) {
		out.push(`Sujungti užsakymai: ${[p.merged_order_ids].flat().map((x) => `#${x}`).join(', ')}`);
		take('merged_order_ids');
	}
	if (p.merged_into_order_id) {
		out.push(`Sujungtas į užsakymą #${p.merged_into_order_id}`);
		take('merged_into_order_id');
	}
	if (Array.isArray(p.fields) && p.fields.length) {
		out.push(`Pakeista: ${(p.fields as string[]).map((f) => FIELD_LABEL[f] ?? f).join(', ')}`);
		take('fields');
	}
	for (const [key, label] of Object.entries(MONEY_LABEL)) {
		if (p[key] === undefined || p[key] === null || p[key] === '') continue;
		const old = key === 'shipping_gross' ? p.old_shipping_gross : undefined;
		out.push(
			old !== undefined
				? `${label}: ${formatMoney(old as string, currency)} → ${formatMoney(p[key] as string, currency)}`
				: `${label}: ${formatMoney(p[key] as string, currency)}`
		);
		take(key, 'old_shipping_gross');
	}
	const kindLabel = event.name.startsWith('ops_discount_') ? DISCOUNT_KIND : SHIPMENT_KIND;
	if (typeof p.kind === 'string' && kindLabel[p.kind]) {
		out.push(kindLabel[p.kind]);
		take('kind');
	}
	if (p.note) {
		out.push(`Pastaba: ${p.note}`);
	}
	take('note');

	for (const [key, value] of Object.entries(p)) {
		if (used.has(key) || HIDDEN.has(key)) continue;
		const v = primitive(value);
		if (v === null) continue;
		out.push(`${KEY_LABEL[key] ?? key}: ${v}`);
	}
	return out;
}
