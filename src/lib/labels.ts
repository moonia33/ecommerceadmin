// Lietuviški statusų ir reikšmių pavadinimai + spalvų tonai Badge komponentui.

export type BadgeTone =
	| 'slate'
	| 'sky'
	| 'amber'
	| 'emerald'
	| 'violet'
	| 'indigo'
	| 'cyan'
	| 'rose'
	| 'orange';

type LabelDef = { label: string; tone: BadgeTone };

const unknown = (value: string): LabelDef => ({ label: value || '—', tone: 'slate' });

export const ORDER_STATUS: Record<string, LabelDef> = {
	pending: { label: 'Laukia apmokėjimo', tone: 'amber' },
	processing: { label: 'Vykdomas', tone: 'sky' },
	completed: { label: 'Įvykdytas', tone: 'emerald' },
	cancelled: { label: 'Atšauktas', tone: 'rose' },
	pending_payment: { label: 'Laukia apmokėjimo', tone: 'amber' },
	paid: { label: 'Apmokėtas', tone: 'emerald' },
	new: { label: 'Naujas', tone: 'sky' },
	reserved: { label: 'Rezervuota', tone: 'violet' },
	packed: { label: 'Supakuota', tone: 'indigo' },
	shipped: { label: 'Išsiųsta', tone: 'cyan' },
	issue: { label: 'Problema', tone: 'rose' }
};

export const PAYMENT_STATUS: Record<string, LabelDef> = {
	unpaid: { label: 'Neapmokėta', tone: 'amber' },
	cod: { label: 'Mokės atsiimdamas', tone: 'violet' },
	partially_refunded: { label: 'Dalinai grąžinta', tone: 'orange' },
	refunded: { label: 'Grąžinta', tone: 'slate' },
	pending: { label: 'Laukiama', tone: 'amber' },
	requires_action: { label: 'Reikia veiksmo', tone: 'orange' },
	processing: { label: 'Vykdoma', tone: 'sky' },
	succeeded: { label: 'Apmokėta', tone: 'emerald' },
	paid: { label: 'Apmokėta', tone: 'emerald' },
	captured: { label: 'Apmokėta', tone: 'emerald' },
	partial: { label: 'Dalinai apmokėta', tone: 'orange' },
	failed: { label: 'Nepavyko', tone: 'rose' },
	cancelled: { label: 'Atšaukta', tone: 'rose' },
	disputed: { label: 'Ginčijama', tone: 'rose' }
};

export const DELIVERY_STATUS: Record<string, LabelDef> = {
	pending: { label: 'Nepraruošta', tone: 'slate' },
	awaiting_stock: { label: 'Laukia prekės', tone: 'amber' },
	packing: { label: 'Komplektuojama', tone: 'violet' },
	packed: { label: 'Supakuota', tone: 'indigo' },
	picked_up: { label: 'Perduota vežėjui', tone: 'cyan' },
	in_transit: { label: 'Kelyje', tone: 'cyan' },
	at_pickup_point: { label: 'Atvyko į tašką', tone: 'emerald' },
	delivered: { label: 'Pristatyta', tone: 'emerald' },
	returning: { label: 'Grąžinama', tone: 'orange' },
	returned: { label: 'Grąžinta', tone: 'rose' },
	cancelled: { label: 'Atšaukta', tone: 'rose' },
	error: { label: 'Klaida', tone: 'rose' }
};

export const FULFILLMENT_MODE: Record<string, LabelDef> = {
	stock: { label: 'Sandėlys', tone: 'sky' },
	dropship: { label: 'Dropship', tone: 'violet' },
	mixed: { label: 'Mišrus', tone: 'indigo' }
};

export const RESERVATION_STATUS: Record<string, LabelDef> = {
	not_needed: { label: 'Nereikalinga', tone: 'slate' },
	pending: { label: 'Laukiama', tone: 'amber' },
	reserved: { label: 'Rezervuota', tone: 'emerald' },
	failed: { label: 'Nepavyko', tone: 'rose' },
	cancelled: { label: 'Atšaukta', tone: 'rose' }
};

export const JOB_STATUS: Record<string, LabelDef> = {
	queued: { label: 'Eilėje', tone: 'slate' },
	running: { label: 'Vykdoma', tone: 'sky' },
	success: { label: 'Sėkminga', tone: 'emerald' },
	failed: { label: 'Nepavyko', tone: 'rose' }
};

export const JOB_TYPE: Record<string, string> = {
	orders_bulk_action: 'Masinis užsakymų veiksmas',
	shipment_labels_bulk: 'Masinė lipdukų generacija'
};

export const EVENT_KIND: Record<string, LabelDef> = {
	fulfillment: { label: 'Įvykdymas', tone: 'violet' },
	delivery: { label: 'Pristatymas', tone: 'cyan' },
	payment: { label: 'Mokėjimas', tone: 'amber' },
	note: { label: 'Pastaba', tone: 'slate' }
};

export const EVENT_NAME: Record<string, string> = {
	ops_confirmed: 'Užsakymas patvirtintas',
	ops_assigned: 'Užsakymas priskirtas',
	ops_moved_to_picking: 'Perkelta į komplektavimą',
	ops_label_generated: 'Lipdukas sugeneruotas',
	ops_mark_shipped: 'Pažymėta kaip išsiųsta',
	ops_refresh_tracking: 'Sekimo informacija atnaujinta',
	ops_payment_reconciled: 'Mokėjimas suderintas',
	ops_payment_mark_paid: 'Pažymėta kaip apmokėta',
	ops_payment_refund: 'Inicijuotas grąžinimas',
	part_created: 'Sukurta vykdymo dalis',
	part_ordered: 'Dalis užsakyta pas tiekėją',
	part_received: 'Prekės gautos sandėlyje',
	part_shipped: 'Tiekėjas išsiuntė',
	part_problem: 'Pažymėta problema',
	part_problem_resolved: 'Problema išspręsta',
	part_route_changed: 'Pakeistas maršrutas',
	part_updated: 'Atnaujinta dalis',
	part_cancelled: 'Dalis atšaukta',
	part_reopened: 'Dalis atkurta',
	part_reset: 'Dalis grąžinta į „Reikia užsakyti“',
	part_status_derived: 'Dalies būsena perskaičiuota',
	part_quantities_changed: 'Pakeisti dalies kiekiai',
	ops_address_updated: 'Pakeistas adresas',
	ops_discount_added: 'Pridėta nuolaida',
	ops_discount_removed: 'Pašalinta nuolaida',
	ops_line_added: 'Pridėta prekė',
	ops_line_removed: 'Pašalinta prekė',
	ops_line_updated: 'Pakeista prekė',
	ops_order_created: 'Užsakymas sukurtas admine',
	ops_order_merged_into: 'Užsakymas sujungtas į kitą',
	ops_orders_merged: 'Užsakymai sujungti',
	ops_order_note: 'Pastaba',
	ops_balance_reconciled: 'Likutis suderintas',
	ops_refund_submitted: 'Grąžinimas pateiktas',
	ops_refund_resolved: 'Grąžinimas užbaigtas',
	ops_return_created: 'Sukurtas grąžinimas',
	ops_return_credited: 'Grąžinimas kredituotas',
	ops_return_received: 'Grąžinta prekė gauta',
	ops_return_shipment: 'Grąžinimo siunta',
	ops_return_status: 'Pakeista grąžinimo būsena',
	ops_shipment_created: 'Sukurta siunta',
	ops_shipment_updated: 'Atnaujinta siunta',
	ops_shipping_updated: 'Pakeistas pristatymas',
	ops_supplier_updated: 'Atnaujinta tiekėjo informacija',
	ops_surcharge_created: 'Sukurta priemoka',
	ops_surcharge_sent: 'Priemokos nuoroda išsiųsta',
	ops_surcharge_paid: 'Priemoka apmokėta',
	ops_surcharge_cancelled: 'Priemoka atšaukta',
	montonio_webhook: 'Montonio pranešimas apie mokėjimą',
	montonio_refund_webhook: 'Montonio pranešimas apie grąžinimą',
	inbank_callback: 'Inbank pranešimas',
	customer_email: 'Klientui išsiųstas laiškas',
	partial_shipment_created: 'Išsiųsta dalis užsakymo',
	supplier_reservation_status_changed: 'Pakeista tiekėjo rezervacija',
	manual_cancel_release_inventory: 'Atšaukus atlaisvintos atsargos',
	manual_paid_capture_inventory: 'Apmokėjus nurašytos atsargos'
};

export const SHIPPING_METHOD: Record<string, string> = {
	dpd_locker: 'DPD paštomatas',
	dpd_courier: 'DPD kurjeris',
	unisend_pickup: 'Unisend paštomatas',
	unisend_courier: 'Unisend kurjeris',
	lpexpress: 'LP Express paštomatas',
	lpexpress_courier: 'LP Express kurjeris'
};

export function orderStatusLabel(value: string): LabelDef {
	return ORDER_STATUS[value] ?? unknown(value);
}

export function paymentStatusLabel(value: string): LabelDef {
	return PAYMENT_STATUS[value] ?? unknown(value);
}

export function deliveryStatusLabel(value: string): LabelDef {
	return DELIVERY_STATUS[value] ?? unknown(value);
}

export function fulfillmentModeLabel(value: string): LabelDef {
	return FULFILLMENT_MODE[value] ?? unknown(value);
}

export function reservationStatusLabel(value: string): LabelDef {
	return RESERVATION_STATUS[value] ?? unknown(value);
}

export function jobStatusLabel(value: string): LabelDef {
	return JOB_STATUS[value] ?? unknown(value);
}

export function jobTypeLabel(value: string): string {
	return JOB_TYPE[value] ?? value;
}

export function eventKindLabel(value: string): LabelDef {
	return EVENT_KIND[value] ?? unknown(value);
}

export function eventNameLabel(value: string): string {
	return EVENT_NAME[value] ?? value;
}

export function shippingMethodLabel(value: string): string {
	return SHIPPING_METHOD[value] ?? (value || '—');
}

export const PURCHASE_ORDER_STATUS: Record<string, LabelDef> = {
	draft: { label: 'Nepaleista', tone: 'amber' },
	ordered: { label: 'Užsakyta, laukiama', tone: 'sky' },
	partially_received: { label: 'Gauta dalis', tone: 'violet' },
	received: { label: 'Gauta', tone: 'emerald' },
	cancelled: { label: 'Atšaukta', tone: 'rose' }
};

export function purchaseOrderStatusLabel(value: string): LabelDef {
	return PURCHASE_ORDER_STATUS[value] ?? unknown(value);
}

// Ar visos užsakymo prekės jau turimos (agregatas iš vykdymo dalių).
export const FULFILLMENT_STATUS: Record<string, LabelDef> = {
	to_order: { label: 'Reikia užsakyti', tone: 'amber' },
	awaiting_supplier: { label: 'Laukiama iš tiekėjo', tone: 'sky' },
	ready: { label: 'Visos prekės turimos', tone: 'emerald' },
	problem: { label: 'Problema', tone: 'rose' }
};

export const FULFILLMENT_PART_STATUS: Record<string, LabelDef> = {
	to_order: { label: 'Reikia užsakyti', tone: 'amber' },
	ordered: { label: 'Užsakyta, laukiama', tone: 'sky' },
	partially_received: { label: 'Gauta dalis', tone: 'violet' },
	in_warehouse: { label: 'Mūsų sandėlyje', tone: 'emerald' },
	shipped: { label: 'Išsiuntė tiekėjas', tone: 'cyan' },
	problem: { label: 'Problema', tone: 'rose' },
	cancelled: { label: 'Atšaukta', tone: 'slate' }
};

export const FULFILLMENT_ROUTE: Record<string, string> = {
	own_stock: 'Iš mūsų sandėlio',
	via_local: 'Per mūsų sandėlį (tiekėjas atveža)',
	supplier_our_label: 'Tiekėjas siunčia su mūsų etikete',
	supplier_own_carrier: 'Tiekėjas siunčia savo kurjeriu'
};

export const ORDER_QUEUE: Record<string, string> = {
	to_order: 'Reikia užsakyti',
	awaiting_supplier: 'Laukiama iš tiekėjo',
	ready_to_pack: 'Paruošta pakuoti',
	packed: 'Supakuota',
	problem: 'Problemos / vėluoja',
	shipped: 'Išsiųsta'
};

export function fulfillmentStatusLabel(value: string): LabelDef {
	return FULFILLMENT_STATUS[value] ?? unknown(value);
}

export function fulfillmentPartStatusLabel(value: string): LabelDef {
	return FULFILLMENT_PART_STATUS[value] ?? unknown(value);
}

export function fulfillmentRouteLabel(value: string): string {
	return FULFILLMENT_ROUTE[value] ?? (value || '—');
}
