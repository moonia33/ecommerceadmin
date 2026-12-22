export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export type Paged<T> = {
	page: number;
	page_size: number;
	total_count: number;
	results: T[];
};

export type OpsShop = {
	id: number | null;
	code: string;
	name: string;
	primary_domain: string;
};

export type OpsCustomer = {
	user_id: number | null;
	email: string;
	full_name: string;
	phone: string;
	company: string;
	is_guest: boolean;
};

export type OpsOrderLine = {
	order_line_id: number;
	variant_id: number | null;
	variant_sku: string;
	barcode: string;
	sku: string;
	name: string;
	qty: number;
	product_id: number | null;
	product_name: string;
	product_slug: string;
	thumbnail_url: string;
	warehouse_code: string;
	warehouse_name: string;
	warehouse_country: string;
	warehouse_kind: string;
	allocated_qty: number;
	unallocated_qty: number;
	returnable: boolean;
	return_days: number;
	returned_qty: number;
	return_deadline: string;
	brand_name: string;
	unit_net: string;
	unit_vat: string;
	unit_gross: string;
	line_total_gross: string;
	is_gift_card?: boolean;
};

export type OpsPickListOrder = {
	order_id: number;
	qty: number;
};

export type OpsPickListRow = {
	variant_id: number | null;
	sku: string;
	barcode: string;
	name: string;
	thumbnail_url: string;
	total_qty: number;
	orders: OpsPickListOrder[];
};

export function fetchOrderPickList(warehouseCode: string): Promise<{ warehouse_code: string; rows: OpsPickListRow[] }> {
	return get('/api/v1/ops/orders/pick-list', { warehouse_code: warehouseCode });
}

export type OpsOrderListItem = {
	id: number;
	shop: OpsShop;
	customer: OpsCustomer;
	status: string;
	payment_status: string;
	delivery_status: string;
	fulfillment_mode: string;
	supplier_reservation_status: string;
	supplier_reference: string;
	fulfillment_status?: string;
	in_supplier_cart?: boolean;
	country_code: string;
	shipping_method: string;
	shipping_country_code: string;
	delivery_min_date: string;
	delivery_max_date: string;
	created_at: string;
	amount_gross: string;
	amount_currency: string;
	matched_items_count: number;
	matched_suppliers: string[];
	matched_lines: OpsOrderLine[];
};

export type OpsOrderAddress = {
	full_name: string;
	company: string;
	line1: string;
	city: string;
	postal_code: string;
	country_code: string;
	phone: string;
};

export type OpsPickupPoint = {
	pickup_point_id: string;
	pickup_point_name: string;
	country_code: string;
	raw: Record<string, unknown>;
};

export type OpsOrderTotals = {
	items_net: string;
	items_vat: string;
	items_gross: string;
	shipping_net: string;
	shipping_vat: string;
	shipping_gross: string;
	discounts_net: string;
	discounts_vat: string;
	discounts_gross: string;
	total_net: string;
	total_vat: string;
	total_gross: string;
	currency: string;
	paid_gross: string;
	balance_due: string;
};

export type OpsOrderDiscount = {
	id: number;
	order_id: number;
	kind: string;
	code: string;
	name: string;
	net: string;
	vat: string;
	gross: string;
};

export type OpsAuditEvent = {
	id: number;
	order_id: number;
	kind: string;
	name: string;
	actor_label: string;
	payload: Record<string, unknown>;
	created_at: string;
};

export type OpsPayment = {
	id: number;
	order_id: number;
	provider: string;
	status: string;
	amount_gross: string;
	currency: string;
	external_id: string;
	provider_label?: string;
	bank_name?: string;
	payer_iban?: string;
	contract_uuid?: string;
	created_at: string;
	updated_at: string;
};

export type OpsCurrencyAmount = {
	currency: string;
	amount: string;
};

export type OpsCustomerStats = {
	orders_count: number;
	paid_orders_count: number;
	total_spent: string;
	total_spent_by_currency?: OpsCurrencyAmount[];
	last_order_at: string;
};

export type OpsOrderDetail = OpsOrderListItem & {
	totals: OpsOrderTotals;
	shipping_address: OpsOrderAddress;
	pickup_point: OpsPickupPoint | null;
	tracking_number: string;
	carrier_code: string;
	carrier_shipment_id: string;
	label_pdf_url: string;
	label_generated_at: string;
	delivered_at: string;
	updated_at: string;
	supplier_notes: string;
	fulfillment_parts?: OpsFulfillmentPart[];
	events: OpsAuditEvent[];
	payments: OpsPayment[];
	customer_stats: OpsCustomerStats | null;
	shipments: OpsShipmentRow[];
	surcharges: OpsSurcharge[];
	discounts: OpsOrderDiscount[];
};

export type OpsFulfillmentPartLine = {
	order_line_id: number;
	variant_id: number | null;
	sku: string;
	name: string;
	supplier_code: string;
	barcode: string;
	trade_pack_qty: number | null;
	qty: number;
	qty_received: number;
	qty_shipped: number;
	/** Kiek jau turime ir galime išsiųsti dabar („Išsiųsti dalį dabar“). */
	qty_shippable: number;
};

export type OpsFulfillmentPart = {
	id: number;
	warehouse_id: number | null;
	warehouse_code: string;
	warehouse_name: string;
	warehouse_kind: string;
	route: string;
	route_overridden: boolean;
	status: string;
	supplier_reference: string;
	expected_date: string;
	is_overdue: boolean;
	problem_reason: string;
	notes: string;
	ordered_at: string;
	received_at: string;
	shipped_at: string;
	supplier_search_url: string;
	next_actions: string[];
	qty_uncovered: number;
	cart_po_id: number | null;
	cart_po_number: string;
	purchase_orders: { id: number; number: string; status: string }[];
	/** Tiekėjo siunčiamos dalies siunta. */
	shipment_id: number | null;
	shipment_tracking_number: string;
	shipment_label_url: string;
	lines: OpsFulfillmentPartLine[];
};

export type OpsFulfillmentPartAction =
	| 'add-to-cart'
	| 'mark-ordered'
	| 'receive'
	| 'mark-shipped'
	| 'report-problem'
	| 'resolve-problem'
	| 'set-route'
	| 'supplier-label';

export type OpsOrderQueue =
	| 'to_order'
	| 'awaiting_supplier'
	| 'ready_to_pack'
	| 'packed'
	| 'problem'
	| 'shipped';

export type OpsShipment = {
	order_id: number;
	delivery_status: string;
	shipping_method: string;
	carrier_code: string;
	carrier_shipment_id: string;
	tracking_number: string;
	label_generated_at: string;
};

export type OpsShipmentRow = {
	id: number;
	order_id: number;
	kind: 'outbound' | 'return';
	status: string;
	/** Tiekėjo siunčiama dalis; tuščios eilutės = siunta veža viską. */
	fulfillment_part_id: number | null;
	lines: { order_line_id: number; sku: string; name: string; qty: number }[];
	shipping_method: string;
	carrier_code: string;
	carrier_shipment_id: string;
	tracking_number: string;
	pickup_locker_id: number | null;
	pickup_point_id: string;
	pickup_point_name: string;
	label_url: string;
	label_generated_at: string;
	notes: string;
	created_at: string;
	updated_at: string;
};

export type OpsSurcharge = {
	id: number;
	order_id: number;
	direction: 'charge' | 'refund';
	source: 'auto' | 'manual';
	amount_gross: string;
	currency: string;
	method: string;
	status: string;
	reason: string;
	payment_url: string;
	emailed_at: string;
	paid_at: string;
	created_at: string;
	refund_in_flight: boolean;
};

export type OpsLockerOption = {
	id: number;
	name: string;
	country_code: string;
	city: string;
	address: string;
};

export type OpsOrderShippingUpdateResult = {
	ok: boolean;
	message: string;
	order_id: number;
	shipping_method: string;
	shipping_gross: string;
	price_delta_gross: string;
	pickup_point_name: string;
	new_shipment_id: number | null;
	balance_due: string;
};

export type OpsInventoryItem = {
	id: number;
	sku: string;
	product_id: number | null;
	product_name: string;
	thumbnail_url: string;
	warehouse_code: string;
	warehouse_kind: string;
	qty_on_hand: number;
	qty_reserved: number;
	qty_available: number;
	offer_visibility: string;
};

export type OpsCatalogProduct = {
	id: number;
	sku: string;
	name: string;
	slug: string;
	is_active: boolean;
	brand_name: string;
	category_id: number | null;
	category_name: string;
	variants_count: number;
	thumbnail_url: string;
};

export type OpsVariantOption = {
	option_type_id: number;
	option_type_code: string;
	option_type_name: string;
	option_value_id: number | null;
	label: string;
};

export type OpsCatalogVariant = {
	id: number;
	sku: string;
	barcode: string;
	name: string;
	price_eur: string;
	cost_eur: string;
	is_active: boolean;
	weight_g: number;
	length_cm: number;
	width_cm: number;
	height_cm: number;
	options: OpsVariantOption[];
};

export type OpsCatalogOffer = {
	inventory_item_id: number;
	variant_id: number | null;
	variant_sku: string;
	warehouse_code: string;
	warehouse_name: string;
	warehouse_kind: string;
	qty_on_hand: number;
	qty_reserved: number;
	qty_available: number;
	offer_visibility: string;
	offer_price_override_eur: string;
};

export type OpsProductTranslation = {
	language_code: string;
	name: string;
	slug: string;
	description: string;
	seo_title: string;
	seo_description: string;
	seo_keywords: string;
};

export type OpsProductFeature = {
	id: number;
	feature_id: number;
	feature_code: string;
	feature_name: string;
	feature_value_id: number;
	value: string;
};

export type OpsProductImage = {
	id: number;
	url: string;
	alt_text: string;
	sort_order: number;
	variant_skus: string[];
};

export type OpsProductVideo = {
	id: number;
	url: string;
	video_type: string;
	language_code: string;
	sort_order: number;
};

export type OpsCatalogProductDetail = OpsCatalogProduct & {
	description: string;
	thumbnail_url: string;
	seo_title: string;
	seo_description: string;
	seo_keywords: string;
	additional_info: Record<string, unknown>;
	brand_id: number | null;
	category_id: number | null;
	group_id: number | null;
	tax_class_id: number | null;
	option_type_ids: number[];
	translations: OpsProductTranslation[];
	features: OpsProductFeature[];
	images: OpsProductImage[];
	videos: OpsProductVideo[];
	variants: OpsCatalogVariant[];
	offers: OpsCatalogOffer[];
	activities: OpsProductActivity[];
};

/** Prekės veiklos ryšys: rule (taisyklė), manual (rankinis), exclude (rankinis išėmimas). */
export type OpsProductActivity = {
	activity_id: number;
	code: string;
	name: string;
	parent_code: string | null;
	source: 'rule' | 'manual' | 'exclude';
	rule_name: string;
};

export type OpsLanguage = { code: string; name: string };

export type OpsLookupOption = { id: number; name: string; code: string; depth: number };

export type OpsFeatureValueOption = { id: number; value: string };

export type OpsFeatureOption = {
	id: number;
	code: string;
	name: string;
	allows_multiple: boolean;
	is_filterable: boolean;
	translations: Record<string, string>;
	values: OpsFeatureValueOption[];
};

export type OpsOptionValueOption = {
	id: number;
	code: string;
	label: string;
	translations: Record<string, string>;
};

export type OpsOptionTypeOption = {
	id: number;
	code: string;
	name: string;
	translations: Record<string, string>;
	values: OpsOptionValueOption[];
};

export type OpsCatalogLookups = {
	default_language: string;
	languages: OpsLanguage[];
	brands: OpsLookupOption[];
	categories: OpsLookupOption[];
	groups: OpsLookupOption[];
	/** Veiklų medis: depth 0 = sritis, 1 = veikla. */
	activities: OpsLookupOption[];
	tax_classes: OpsLookupOption[];
	features: OpsFeatureOption[];
	option_types: OpsOptionTypeOption[];
};

export type OpsProductUpdatePayload = {
	name?: string;
	slug?: string;
	description?: string;
	seo_title?: string;
	seo_description?: string;
	seo_keywords?: string;
	is_active?: boolean;
	brand_id?: number | null;
	category_id?: number | null;
	group_id?: number | null;
	tax_class_id?: number | null;
	additional_info?: Record<string, unknown>;
	translations?: OpsProductTranslation[];
	feature_value_ids?: number[];
	option_type_ids?: number[];
	video_urls?: string[];
};

export type OpsVariantUpdatePayload = {
	name?: string;
	barcode?: string;
	price_eur?: string;
	cost_eur?: string | null;
	is_active?: boolean;
	weight_g?: number;
	length_cm?: number;
	width_cm?: number;
	height_cm?: number;
	options?: { option_type_id: number; option_value_id: number | null }[];
};

export type OpsJob = {
	id: number;
	job_type: string;
	status: string;
	shop_id: number | null;
	actor_user_id: number | null;
	request_payload: Record<string, unknown>;
	result_payload: Record<string, unknown>;
	error_message: string;
	started_at: string;
	completed_at: string;
	created_at: string;
	updated_at: string;
};

export type OpsCustomerListItem = {
	id: number;
	email: string;
	first_name: string;
	last_name: string;
	full_name: string;
	phone: string;
	is_active: boolean;
	is_staff: boolean;
	date_joined: string;
	last_login: string;
	orders_count: number;
	paid_orders_count: number;
	total_spent: string;
	total_spent_by_currency?: OpsCurrencyAmount[];
	last_order_at: string;
	groups: string[];
};

export type OpsCustomerPhone = {
	phone: string;
	label: string;
	is_primary: boolean;
	is_verified: boolean;
};

export type OpsCustomerAddress = {
	id: number;
	label: string;
	full_name: string;
	company: string;
	company_reg_no: string;
	company_vat_no: string;
	line1: string;
	city: string;
	postal_code: string;
	country_code: string;
	phone: string;
	is_default_shipping: boolean;
	is_default_billing: boolean;
};

export type OpsCustomerOrder = {
	id: number;
	status: string;
	payment_status: string;
	delivery_status: string;
	created_at: string;
	amount_gross: string;
	currency: string;
	items_count: number;
};

export type OpsCustomerDetail = OpsCustomerListItem & {
	phones: OpsCustomerPhone[];
	addresses: OpsCustomerAddress[];
	pickup_point: OpsPickupPoint | null;
	orders: OpsCustomerOrder[];
};

export type OpsActionResult = {
	ok: boolean;
	message: string;
	updated_ids: number[];
	failed_ids: number[];
};

export type MeOut = {
	email: string;
	first_name: string;
	last_name: string;
	is_staff?: boolean;
};

export class ApiError extends Error {
	status: number;
	response?: Response;

	constructor(message: string, status: number, response?: Response) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.response = response;
	}
}

export function getBaseUrl(): string {
	const configured =
		(import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000';
	return configured.replace(/\/$/, '');
}

export function mediaUrl(path: string): string {
	if (!path) return '';
	if (path.startsWith('http://') || path.startsWith('https://')) return path;
	return `${getBaseUrl()}${path.startsWith('/') ? '' : '/'}${path}`;
}

function toQueryString(params: QueryParams): string {
	const entries = Object.entries(params)
		.filter(([, value]) => value !== undefined && value !== null && value !== '')
		.map(([key, value]) => [key, String(value)] as const);

	if (!entries.length) return '';
	return `?${entries.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`;
}

async function parseJsonSafely(response: Response): Promise<unknown> {
	if (response.status === 204) return undefined;
	const text = await response.text();
	if (!text) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

async function request<T>(
	path: string,
	init: RequestInit = {},
	retryOnUnauthorized = true
): Promise<T> {
	const url = `${getBaseUrl()}${path}`;

	const response = await fetch(url, {
		credentials: 'include',
		...init,
		headers: {
			Accept: 'application/json',
			...(init.headers ?? {})
		}
	});

	if (response.status === 401 && retryOnUnauthorized) {
		const refreshResponse = await fetch(`${getBaseUrl()}/api/v1/auth/refresh`, {
			method: 'POST',
			credentials: 'include',
			headers: { Accept: 'application/json', 'Content-Type': 'application/json' }
		});
		if (refreshResponse.ok) {
			return request<T>(path, init, false);
		}
	}

	if (!response.ok) {
		const body = await parseJsonSafely(response);
		const detail =
			typeof body === 'object' && body !== null && 'detail' in body
				? String((body as { detail?: string }).detail ?? '')
				: undefined;
		throw new ApiError(
			detail || `Request failed: ${response.status} ${response.statusText}`,
			response.status,
			response
		);
	}

	return (await parseJsonSafely(response)) as T;
}

async function requestBlob(path: string, body?: unknown): Promise<{ blob: Blob; filename: string }> {
	const url = `${getBaseUrl()}${path}`;
	const response = await fetch(url, {
		method: 'POST',
		credentials: 'include',
		headers: { Accept: '*/*', 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	if (!response.ok) {
		const text = await response.text();
		let detail = `Request failed: ${response.status} ${response.statusText}`;
		try {
			const parsed = JSON.parse(text) as { detail?: string };
			if (parsed.detail) detail = parsed.detail;
		} catch {
			/* non-JSON error body */
		}
		throw new ApiError(detail, response.status, response);
	}
	const disposition = response.headers.get('content-disposition') ?? '';
	const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(disposition);
	const filename = match ? decodeURIComponent(match[1].replace(/"/g, '')) : 'export';
	return { blob: await response.blob(), filename };
}

export function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function get<T>(path: string, params: QueryParams = {}): Promise<T> {
	return request<T>(`${path}${toQueryString(params)}`);
}

function post<T>(path: string, body?: unknown): Promise<T> {
	return request<T>(path, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}

function patch<T>(path: string, body?: unknown): Promise<T> {
	return request<T>(path, {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}

// --- Auth ---

export async function loginWithCredentials(payload: {
	email: string;
	password: string;
}): Promise<{ status: string }> {
	const response = await fetch(`${getBaseUrl()}/api/v1/auth/login`, {
		method: 'POST',
		credentials: 'include',
		headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	const body = await parseJsonSafely(response);
	if (!response.ok) {
		const detail =
			typeof body === 'object' && body !== null && 'detail' in body
				? String((body as { detail?: string }).detail ?? '')
				: 'Login failed';
		throw new ApiError(detail, response.status, response);
	}
	return body as { status: string };
}

export function logout(): Promise<{ status: string }> {
	return post<{ status: string }>('/api/v1/auth/logout');
}

export function fetchMe(): Promise<MeOut> {
	return get<MeOut>('/api/v1/auth/me');
}

// --- Orders ---

export function fetchShops(): Promise<OpsShop[]> {
	return get<OpsShop[]>('/api/v1/ops/shops');
}

export function fetchOrders(params: QueryParams = {}): Promise<Paged<OpsOrderListItem>> {
	return get<Paged<OpsOrderListItem>>('/api/v1/ops/orders', { page_size: 50, ...params });
}

export function fetchOrderDetail(orderId: number | string): Promise<OpsOrderDetail> {
	return get<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}`);
}

export function fetchOrderQueues(shopCode = ''): Promise<Record<OpsOrderQueue, number>> {
	return get<Record<OpsOrderQueue, number>>(
		'/api/v1/ops/orders/queues',
		shopCode ? { shop_code: shopCode } : {}
	);
}

export function fulfillmentPartAction(
	orderId: number | string,
	partId: number,
	action: OpsFulfillmentPartAction,
	payload: {
		note?: string;
		supplier_reference?: string;
		expected_date?: string | null;
		reason?: string;
		route?: string;
		tracking_number?: string;
		carrier_code?: string;
		lines?: { order_line_id: number; qty: number }[];
	} = {}
): Promise<OpsOrderDetail> {
	return post<OpsOrderDetail>(
		`/api/v1/ops/orders/${orderId}/fulfillment-parts/${partId}/actions/${action}`,
		payload
	);
}

export function updateFulfillmentPart(
	orderId: number | string,
	partId: number,
	payload: {
		supplier_reference?: string;
		expected_date?: string;
		clear_expected_date?: boolean;
		notes?: string;
	}
): Promise<OpsOrderDetail> {
	return patch<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/fulfillment-parts/${partId}`, payload);
}

export function orderAction(
	orderId: number | string,
	action: 'confirm' | 'assign' | 'move-to-picking',
	payload: { assignee?: string; note?: string } = {}
): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/orders/${orderId}/actions/${action}`, payload);
}

export function ordersBulkAction(payload: {
	action: string;
	selected_ids: number[];
	assignee?: string;
	note?: string;
}): Promise<OpsJob> {
	return post<OpsJob>('/api/v1/ops/orders/actions/bulk', payload);
}

// --- Shipments ---

export function fetchShipments(params: QueryParams = {}): Promise<Paged<OpsShipment>> {
	return get<Paged<OpsShipment>>('/api/v1/ops/shipments', { page_size: 50, ...params });
}

export function generateShipmentLabel(orderId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/shipments/${orderId}/label`);
}

export function generateShipmentLabelsBulk(orderIds: number[]): Promise<OpsJob> {
	return post<OpsJob>('/api/v1/ops/shipments/labels/bulk', { order_ids: orderIds });
}

export function fetchShipmentLabelJob(jobId: number | string): Promise<OpsJob> {
	return get<OpsJob>(`/api/v1/ops/shipments/labels/${jobId}`);
}

export function markShipmentShipped(orderId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/shipments/${orderId}/mark-shipped`);
}

export function refreshShipmentTracking(orderId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/shipments/${orderId}/refresh-tracking`);
}

// --- Payments ---

export function fetchPayments(params: QueryParams = {}): Promise<Paged<OpsPayment>> {
	return get<Paged<OpsPayment>>('/api/v1/ops/payments', { page_size: 50, ...params });
}

export function fetchPayment(paymentId: number | string): Promise<OpsPayment> {
	return get<OpsPayment>(`/api/v1/ops/payments/${paymentId}`);
}

export function paymentActionError(e: unknown, action: string): string {
	if (!(e instanceof ApiError)) return 'Veiksmas nepavyko.';
	if (action === 'refund' && e.status === 409) {
		return 'Inbank sutartis nerasta, todėl grąžinimas neatliktas. Mokėjimas nepakeistas.';
	}
	if (action === 'refund' && e.status === 502) {
		return `Inbank sutarties atšaukti nepavyko, mokėjimas nepakeistas. ${e.message}`;
	}
	return e.message;
}

export function paymentAction(
	paymentId: number | string,
	action: 'reconcile' | 'mark-paid' | 'refund',
	payload: { note?: string } = {}
): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/payments/${paymentId}/${action}`, payload);
}

// --- Inventory ---

export function fetchInventoryAlerts(params: QueryParams = {}): Promise<Paged<OpsInventoryItem>> {
	return get<Paged<OpsInventoryItem>>('/api/v1/ops/inventory/alerts', {
		threshold: 0,
		...params
	});
}

export function fetchInventoryItems(params: QueryParams = {}): Promise<Paged<OpsInventoryItem>> {
	return get<Paged<OpsInventoryItem>>('/api/v1/ops/inventory/items', { page_size: 50, ...params });
}

export function createInventoryItem(payload: {
	variant_id: number;
	warehouse_id: number;
	qty?: number;
	offer_visibility?: string;
}): Promise<OpsInventoryItem> {
	return post<OpsInventoryItem>('/api/v1/ops/inventory/items', payload);
}

export function adjustInventoryItem(
	itemId: number | string,
	payload: { delta: number; reason_code: string; comment?: string; confirm_remote?: boolean }
): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/inventory/items/${itemId}/adjust`, payload);
}

export type OpsInventoryAdjustment = {
	id: number;
	sku: string;
	product_id: number | null;
	product_name: string;
	warehouse_code: string;
	warehouse_kind: string;
	delta: number;
	qty_before: number;
	qty_after: number;
	reason_code: string;
	comment: string;
	user_email: string;
	created_at: string;
};

export function fetchInventoryAdjustments(
	params: QueryParams = {}
): Promise<Paged<OpsInventoryAdjustment>> {
	return get<Paged<OpsInventoryAdjustment>>('/api/v1/ops/inventory/adjustments', params);
}

// --- Catalog ---

export function fetchCatalogProducts(
	params: QueryParams = {}
): Promise<Paged<OpsCatalogProduct>> {
	return get<Paged<OpsCatalogProduct>>('/api/v1/ops/catalog/products', {
		page_size: 50,
		...params
	});
}

export function fetchCatalogProduct(productId: number | string): Promise<OpsCatalogProductDetail> {
	return get<OpsCatalogProductDetail>(`/api/v1/ops/catalog/products/${productId}`);
}

// Lookups kešas — kategorijos/brandai/features keičiasi retai, o endpoint'as
// yra sunkiausias per product open. TTL 5 min, dedupe lygiagrečių kvietimų.
const LOOKUPS_TTL_MS = 5 * 60 * 1000;
let _lookupsCache: { ts: number; data: OpsCatalogLookups } | null = null;
let _lookupsPromise: Promise<OpsCatalogLookups> | null = null;

export function fetchCatalogLookups(force = false): Promise<OpsCatalogLookups> {
	if (!force) {
		if (_lookupsCache && Date.now() - _lookupsCache.ts < LOOKUPS_TTL_MS) {
			return Promise.resolve(_lookupsCache.data);
		}
		if (_lookupsPromise) return _lookupsPromise;
	}
	_lookupsPromise = get<OpsCatalogLookups>('/api/v1/ops/catalog/lookups')
		.then((data) => {
			_lookupsCache = { ts: Date.now(), data };
			return data;
		})
		.finally(() => {
			_lookupsPromise = null;
		});
	return _lookupsPromise;
}

export function invalidateCatalogLookups() {
	_lookupsCache = null;
}

export function updateCatalogProduct(
	productId: number | string,
	payload: OpsProductUpdatePayload
): Promise<OpsCatalogProductDetail> {
	return patch<OpsCatalogProductDetail>(`/api/v1/ops/catalog/products/${productId}`, payload);
}

export interface OpsTranslateProductResult {
	translated: string[];
	skipped: string[];
	translations: OpsProductTranslation[];
}

export function translateCatalogProduct(
	productId: number | string,
	payload: { target_languages: string[]; overwrite?: boolean }
): Promise<OpsTranslateProductResult> {
	return post<OpsTranslateProductResult>(
		`/api/v1/ops/catalog/products/${productId}/translate`,
		payload
	);
}

export function updateCatalogVariant(
	variantId: number | string,
	payload: OpsVariantUpdatePayload
): Promise<OpsCatalogVariant> {
	return patch<OpsCatalogVariant>(`/api/v1/ops/catalog/variants/${variantId}`, payload);
}

export function createCatalogProduct(payload: {
	name: string;
	sku?: string;
	brand_id?: number | null;
	category_id?: number | null;
	group_id?: number | null;
	price_eur?: string;
}) {
	return post<{ id: number }>('/api/v1/ops/catalog/products', payload);
}

export function uploadProductImage(productId: number | string, file: File) {
	const fd = new FormData();
	fd.append('file', file);
	return request(`/api/v1/ops/catalog/products/${productId}/images`, { method: 'POST', body: fd });
}

export function deleteProductImage(imageId: number | string) {
	return request(`/api/v1/ops/catalog/images/${imageId}`, { method: 'DELETE' });
}

export function createCatalogVariant(
	productId: number | string,
	payload: { sku: string; name?: string; barcode?: string; price_eur?: string; cost_eur?: string; option_value_ids?: number[] }
) {
	return post<OpsCatalogVariant>(`/api/v1/ops/catalog/products/${productId}/variants`, payload);
}

export function deleteCatalogVariant(variantId: number | string) {
	return request(`/api/v1/ops/catalog/variants/${variantId}`, { method: 'DELETE' });
}

export function createFeatureValue(
	featureId: number | string,
	value: string
): Promise<OpsFeatureValueOption> {
	return post<OpsFeatureValueOption>(`/api/v1/ops/catalog/features/${featureId}/values`, { value });
}

export function toggleCatalogProduct(productId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/catalog/products/${productId}/toggle-active`);
}

export function updateVariantPrice(
	variantId: number | string,
	priceEur: string
): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/catalog/variants/${variantId}/update-price`, {
		price_eur: priceEur
	});
}

export function setOfferVisibility(
	inventoryItemId: number | string,
	visibility: 'NORMAL' | 'OUTLET'
): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/catalog/offers/${inventoryItemId}/set-visibility`, {
		visibility
	});
}

export type CatalogActivityAction = 'add_activity' | 'exclude_activity' | 'clear_activity';

export function catalogBulkAction(
	action: 'activate_products' | 'deactivate_products' | 'assign_category' | 'assign_group' | CatalogActivityAction,
	productIds: number[],
	opts?: { categoryId?: number | null; groupId?: number | null; activityId?: number | null }
): Promise<OpsActionResult> {
	return post<OpsActionResult>('/api/v1/ops/catalog/bulk-actions', {
		action,
		product_ids: productIds,
		...(action === 'assign_category' ? { category_id: opts?.categoryId ?? null } : {}),
		...(action === 'assign_group' ? { group_id: opts?.groupId ?? null } : {}),
		...(action.endsWith('_activity') ? { activity_id: opts?.activityId ?? null } : {})
	});
}

// --- Customers ---

export function fetchCustomers(params: QueryParams = {}): Promise<Paged<OpsCustomerListItem>> {
	return get<Paged<OpsCustomerListItem>>('/api/v1/ops/customers', { page_size: 50, ...params });
}

export function fetchCustomer(userId: number | string): Promise<OpsCustomerDetail> {
	return get<OpsCustomerDetail>(`/api/v1/ops/customers/${userId}`);
}

export function toggleCustomerActive(userId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/customers/${userId}/toggle-active`);
}

// --- Audit & jobs ---

export function fetchAuditEvents(params: QueryParams = {}): Promise<Paged<OpsAuditEvent>> {
	return get<Paged<OpsAuditEvent>>('/api/v1/ops/audit/events', { page_size: 50, ...params });
}

export function fetchJobs(params: QueryParams = {}): Promise<Paged<OpsJob>> {
	return get<Paged<OpsJob>>('/api/v1/ops/jobs', { page_size: 50, ...params });
}

export function fetchJob(jobId: number | string): Promise<OpsJob> {
	return get<OpsJob>(`/api/v1/ops/jobs/${jobId}`);
}

export function retryJob(jobId: number | string): Promise<OpsJob> {
	return post<OpsJob>(`/api/v1/ops/jobs/${jobId}/retry`);
}

// --- Shipments registry / order management ---

export function fetchShipmentRegistry(params: QueryParams = {}): Promise<Paged<OpsShipmentRow>> {
	return get<Paged<OpsShipmentRow>>('/api/v1/ops/shipments/registry', {
		page_size: 50,
		...params
	});
}

export function fetchLockers(params: QueryParams = {}): Promise<OpsLockerOption[]> {
	return get<OpsLockerOption[]>('/api/v1/ops/lockers', params);
}

export function createShipment(
	orderId: number | string,
	payload: {
		kind?: 'outbound' | 'return';
		shipping_method?: string;
		carrier_code?: string;
		tracking_number?: string;
		pickup_locker_id?: number | null;
		notes?: string;
	}
): Promise<OpsShipmentRow> {
	return post<OpsShipmentRow>(`/api/v1/ops/orders/${orderId}/shipments`, payload);
}

/** „Išsiųsti dalį dabar“: siunta tik su pasirinktomis, jau turimomis prekėmis. */
export function createPartialShipment(
	orderId: number | string,
	lines: { order_line_id: number; qty: number }[]
): Promise<OpsShipmentRow> {
	return post<OpsShipmentRow>(`/api/v1/ops/orders/${orderId}/shipments/partial`, { lines });
}

export function updateShipment(
	shipmentId: number | string,
	payload: {
		kind?: 'outbound' | 'return';
		status?: string;
		shipping_method?: string;
		carrier_code?: string;
		tracking_number?: string;
		carrier_shipment_id?: string;
		pickup_locker_id?: number | null;
		notes?: string;
	}
): Promise<OpsShipmentRow> {
	return patch<OpsShipmentRow>(`/api/v1/ops/shipments/${shipmentId}`, payload);
}

export function generateLabelForShipment(shipmentId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/shipments/id/${shipmentId}/label`);
}

export function updateOrderShipping(
	orderId: number | string,
	payload: { shipping_method?: string; pickup_locker_id?: number | null }
): Promise<OpsOrderShippingUpdateResult> {
	return patch<OpsOrderShippingUpdateResult>(
		`/api/v1/ops/orders/${orderId}/shipping`,
		payload
	);
}

export function createSurcharge(
	orderId: number | string,
	payload: {
		amount_gross: string;
		reason?: string;
		method?: 'montonio' | 'bank_transfer';
		send_email?: boolean;
		language_code?: string;
	}
): Promise<OpsSurcharge> {
	return post<OpsSurcharge>(`/api/v1/ops/orders/${orderId}/surcharges`, payload);
}

export function createOrder(payload: {
	user_email?: string;
	user_id?: number;
	shipping_method?: string;
	pickup_locker_id?: number | null;
	shipping_full_name?: string;
	shipping_phone?: string;
	shipping_line1?: string;
	shipping_city?: string;
	shipping_postal_code?: string;
	shipping_country_code?: string;
	shipping_net_manual?: string;
	status?: string;
	note?: string;
	lines: { variant_id: number; qty: number }[];
}): Promise<OpsOrderDetail> {
	return post<OpsOrderDetail>('/api/v1/ops/orders', payload);
}

export function mergeOrders(
	primaryOrderId: number,
	mergedOrderIds: number[]
): Promise<OpsActionResult> {
	return post<OpsActionResult>('/api/v1/ops/orders/actions/merge', {
		primary_order_id: primaryOrderId,
		merged_order_ids: mergedOrderIds
	});
}

export type OpsVariantPicker = {
	variant_id: number;
	sku: string;
	barcode: string;
	name: string;
	product_id: number | null;
	product_name: string;
	product_slug: string;
	thumbnail_url: string;
	is_active: boolean;
	unit_net: string;
	unit_gross: string;
	stock_available: number;
};

export function searchVariants(params: QueryParams = {}): Promise<OpsVariantPicker[]> {
	return get<OpsVariantPicker[]>('/api/v1/ops/catalog/variants/search', params);
}

export function fetchOrderAddresses(orderId: number | string): Promise<OpsCustomerAddress[]> {
	return get<OpsCustomerAddress[]>(`/api/v1/ops/orders/${orderId}/addresses`);
}

export function updateOrderAddress(
	orderId: number | string,
	payload: {
		user_address_id?: number;
		full_name?: string;
		company?: string;
		line1?: string;
		city?: string;
		postal_code?: string;
		country_code?: string;
		phone?: string;
		save_to_customer?: boolean;
		set_default_shipping?: boolean;
	}
): Promise<OpsOrderDetail> {
	return patch<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/address`, payload);
}

export function updateOrderSupplier(
	orderId: number | string,
	payload: {
		supplier_reservation_status?: string;
		supplier_reference?: string;
		supplier_notes?: string;
	}
): Promise<OpsOrderDetail> {
	return patch<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/supplier`, payload);
}

export function addOrderLine(
	orderId: number | string,
	payload: { variant_id: number; qty: number; offer_id?: number }
): Promise<OpsOrderDetail> {
	return post<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/lines`, payload);
}

export function updateOrderLine(
	orderId: number | string,
	lineId: number,
	payload: { qty?: number; unit_gross?: string; unit_net?: string; name?: string }
): Promise<OpsOrderDetail> {
	return patch<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/lines/${lineId}`, payload);
}

export type OpsInvoiceLine = {
	id: number;
	line_type: string;
	name: string;
	sku: string;
	qty: number;
	unit_net: string;
	vat_rate: string;
	total_gross: string;
	credited_qty: number;
};

export type OpsInvoice = {
	id: number;
	number: string;
	kind: string;
	status: string;
	order_id: number;
	issue_date: string;
	currency: string;
	total_gross: string;
	language_code: string;
	emailed_at: string;
	has_pdf: boolean;
	credit_of_number: string;
	buyer_name: string;
	buyer_email: string;
};

export type OpsInvoiceDetail = OpsInvoice & {
	lines: OpsInvoiceLine[];
};

export function fetchInvoices(
	params: QueryParams = {}
): Promise<Paged<OpsInvoice>> {
	return get<Paged<OpsInvoice>>('/api/v1/ops/invoices/registry', {
		page_size: 50,
		...params
	});
}

export function fetchOrderInvoices(orderId: number | string): Promise<OpsInvoice[]> {
	return get<OpsInvoice[]>('/api/v1/ops/invoices', { order_id: orderId });
}

export function fetchInvoiceDetail(invoiceId: number): Promise<OpsInvoiceDetail> {
	return get<OpsInvoiceDetail>(`/api/v1/ops/invoices/${invoiceId}`);
}

export function issueOrderInvoice(orderId: number | string): Promise<OpsInvoice> {
	return post<OpsInvoice>(`/api/v1/ops/orders/${orderId}/invoice`);
}

export function createCreditInvoice(
	invoiceId: number,
	payload: {
		lines?: { invoice_line_id: number; qty: number }[];
		discount_gross?: string;
		send_email?: boolean;
	}
): Promise<OpsInvoice> {
	return post<OpsInvoice>(`/api/v1/ops/invoices/${invoiceId}/credit`, payload);
}

export function cancelInvoice(invoiceId: number): Promise<OpsInvoice> {
	return post<OpsInvoice>(`/api/v1/ops/invoices/${invoiceId}/cancel`);
}

export function resendInvoice(invoiceId: number): Promise<unknown> {
	return post(`/api/v1/ops/invoices/${invoiceId}/resend`);
}

export function invoicePdfUrl(invoiceId: number): string {
	return `${getBaseUrl()}/api/v1/ops/invoices/${invoiceId}/pdf`;
}

export type OpsGiftCardAct = {
	id: number;
	number: string;
	order_id: number;
	issue_date: string;
	currency: string;
	total: string;
	cards_count: number;
	has_pdf: boolean;
	emailed_at: string;
	accounting_emailed_at: string;
};

export async function fetchGiftCardAct(orderId: number | string): Promise<OpsGiftCardAct | null> {
	try {
		return await get<OpsGiftCardAct>(`/api/v1/ops/orders/${orderId}/gift-card-act`);
	} catch (e) {
		if (e instanceof ApiError && e.status === 404) return null;
		throw e;
	}
}

export function issueGiftCardAct(orderId: number | string): Promise<OpsGiftCardAct> {
	return post<OpsGiftCardAct>(`/api/v1/ops/orders/${orderId}/gift-card-act`);
}

export function resendGiftCardAct(orderId: number | string): Promise<OpsActionResult> {
	return post<OpsActionResult>(`/api/v1/ops/orders/${orderId}/gift-card-act/resend`);
}

export function giftCardActPdfUrl(orderId: number | string): string {
	return `${getBaseUrl()}/api/v1/ops/orders/${orderId}/gift-card-act/pdf`;
}

export async function exportInvoices(
	format: 'pdf_zip' | 'csv',
	payload: {
		invoice_ids?: number[];
		q?: string;
		kind?: string;
		status?: string;
		order_id?: number;
		date_from?: string;
		date_to?: string;
	}
): Promise<{ blob: Blob; filename: string }> {
	return requestBlob('/api/v1/ops/invoices/export', { format, ...payload });
}

// --- Returns (RMA) ---

export type OpsReturnLine = {
	id: number;
	order_line_id: number;
	sku: string;
	name: string;
	qty: number;
	received_qty: number;
	credited_qty: number;
	reason: string;
	returnable: boolean;
	return_days: number;
};

export type OpsReturn = {
	id: number;
	number: string;
	status: string;
	order_id: number;
	note: string;
	shipment_id: number | null;
	tracking_number: string;
	credit_invoice_id: number | null;
	credit_invoice_number: string;
	decided_at: string;
	received_at: string;
	completed_at: string;
	created_at: string;
	lines: OpsReturnLine[];
};

export type OpsWarehouse = {
	id: number;
	code: string;
	name: string;
	kind: string;
	country_code: string;
	fulfillment_route?: string;
	effective_fulfillment_route?: string;
	supplier_search_url?: string;
};

let _whCache: { ts: number; data: OpsWarehouse[] } | null = null;

export function updateWarehouse(
	id: number,
	payload: { fulfillment_route?: string; supplier_search_url?: string }
): Promise<OpsWarehouse> {
	return patch<OpsWarehouse>(`/api/v1/ops/warehouses/${id}`, payload).then((w) => {
		_whCache = null;
		return w;
	});
}

export function fetchWarehouses(force = false): Promise<OpsWarehouse[]> {
	if (!force && _whCache && Date.now() - _whCache.ts < LOOKUPS_TTL_MS) {
		return Promise.resolve(_whCache.data);
	}
	return get<OpsWarehouse[]>('/api/v1/ops/warehouses').then((data) => {
		_whCache = { ts: Date.now(), data };
		return data;
	});
}

export function fetchOrderReturns(orderId: number | string): Promise<OpsReturn[]> {
	return get<OpsReturn[]>('/api/v1/ops/returns', { order_id: orderId });
}

export function createOrderReturn(
	orderId: number | string,
	payload: {
		lines: { order_line_id: number; qty: number; reason?: string }[];
		note?: string;
		approve?: boolean;
		allow_expired?: boolean;
	}
): Promise<OpsReturn> {
	return post<OpsReturn>(`/api/v1/ops/orders/${orderId}/returns`, payload);
}

export function setReturnStatus(returnId: number, status: string): Promise<OpsReturn> {
	return post<OpsReturn>(`/api/v1/ops/returns/${returnId}/status/${status}`);
}

export function addReturnShipment(
	returnId: number,
	payload: { carrier_code?: string; tracking_number?: string; notes?: string }
): Promise<OpsReturn> {
	return post<OpsReturn>(`/api/v1/ops/returns/${returnId}/shipment`, payload);
}

export function receiveReturn(
	returnId: number,
	payload: { lines: { return_line_id: number; qty: number }[]; restock_warehouse_id?: number }
): Promise<OpsReturn> {
	return post<OpsReturn>(`/api/v1/ops/returns/${returnId}/receive`, payload);
}

export function creditReturn(
	returnId: number,
	payload: { discount_gross?: string; send_email?: boolean }
): Promise<OpsReturn> {
	return post<OpsReturn>(`/api/v1/ops/returns/${returnId}/credit`, payload);
}

export function addOrderDiscount(
	orderId: number | string,
	payload: { kind: 'percent' | 'amount' | 'coupon'; value?: string; code?: string; name?: string }
): Promise<OpsOrderDetail> {
	return post<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/discount`, payload);
}

export function removeOrderDiscount(
	orderId: number | string,
	discountId: number
): Promise<OpsOrderDetail> {
	return post<OpsOrderDetail>(`/api/v1/ops/orders/${orderId}/discounts/${discountId}/remove`);
}

export function collectSurcharge(
	surchargeId: number,
	payload: { method: 'montonio' | 'bank_transfer'; send_email?: boolean }
): Promise<OpsSurcharge> {
	return post<OpsSurcharge>(`/api/v1/ops/surcharges/${surchargeId}/collect`, payload);
}

export function markSurchargePaid(surchargeId: number): Promise<OpsSurcharge> {
	return post<OpsSurcharge>(`/api/v1/ops/surcharges/${surchargeId}/mark-paid`);
}

export function resolveSurcharge(surchargeId: number): Promise<OpsSurcharge> {
	return post<OpsSurcharge>(`/api/v1/ops/surcharges/${surchargeId}/resolve`);
}

export function refundSurcharge(surchargeId: number): Promise<OpsSurcharge> {
	return post<OpsSurcharge>(`/api/v1/ops/surcharges/${surchargeId}/refund`);
}

export function cancelSurcharge(surchargeId: number): Promise<OpsSurcharge> {
	return post<OpsSurcharge>(`/api/v1/ops/surcharges/${surchargeId}/cancel`);
}

// --- CMS: pages, blog, editor media ---

export type TiptapDoc = { type: 'doc'; content?: unknown[] };

export type CmsOption = { id: number | null; code: string; name: string };

export type CmsLookups = {
	default_language: string;
	languages: CmsOption[];
	shops: CmsOption[];
	page_categories: CmsOption[];
	blog_categories: CmsOption[];
};

export type CmsMedia = { id: number; url: string; alt_text: string; width: number | null; height: number | null };

export type CmsPageTranslation = {
	language_code: string;
	title: string;
	seo_title: string;
	seo_description: string;
	hero_image: string;
	hero_image_alt: string;
	body_json: TiptapDoc | null;
	body_markdown: string;
};

export type CmsPageListItem = {
	id: number;
	slug: string;
	shop_id: number | null;
	shop_code: string;
	category: string;
	title: string;
	is_active: boolean;
	languages: string[];
	uses_editor: boolean;
	updated_at: string;
};

export type CmsPageDetail = CmsPageListItem & {
	category_id: number | null;
	sort_order: number;
	translations: CmsPageTranslation[];
};

export type CmsPageTranslationIn = {
	language_code: string;
	title: string;
	seo_title: string;
	seo_description: string;
	hero_image_alt: string;
	body_json: TiptapDoc | null;
	remove_hero_image?: boolean;
};

export type CmsPageIn = {
	slug: string;
	shop_id: number | null;
	category_id: number | null;
	sort_order: number;
	is_active: boolean;
	translations: CmsPageTranslationIn[];
};

export type BlogState = 'draft' | 'scheduled' | 'published';

export type BlogTranslation = {
	language_code: string;
	slug: string;
	title: string;
	excerpt: string;
	body_json: TiptapDoc | null;
	seo_title: string;
	seo_description: string;
	cover_image_alt: string;
	reading_minutes?: number;
};

export type BlogProductRef = { id: number; sku: string; name: string; image: string };

export type BlogPostListItem = {
	id: number;
	shop_id: number | null;
	shop_code: string;
	status: 'draft' | 'published';
	state: BlogState;
	published_at: string | null;
	title: string;
	slug: string;
	languages: string[];
	cover_image: string;
	author_name: string;
	is_featured: boolean;
	updated_at: string;
};

export type BlogPostDetail = BlogPostListItem & {
	category_ids: number[];
	related_products: BlogProductRef[];
	related_category_ids: number[];
	translations: BlogTranslation[];
};

export type BlogPostIn = {
	shop_id: number | null;
	status: 'draft' | 'published';
	published_at: string | null;
	author_name: string;
	is_featured: boolean;
	category_ids: number[];
	related_product_ids: number[];
	related_category_ids: number[];
	remove_cover_image?: boolean;
	translations: BlogTranslation[];
};

export type BlogCategoryTranslation = { language_code: string; name: string; description: string };

export type BlogCategory = {
	id: number;
	slug: string;
	shop_id: number | null;
	sort_order: number;
	is_active: boolean;
	translations: BlogCategoryTranslation[];
};

export type BlogCategoryIn = Omit<BlogCategory, 'id'>;

function upload<T>(path: string, file: File, extra: Record<string, string> = {}): Promise<T> {
	const fd = new FormData();
	fd.append('file', file);
	return request<T>(`${path}${toQueryString(extra)}`, { method: 'POST', body: fd });
}

let cmsLookupsCache: CmsLookups | null = null;

export async function fetchCmsLookups(force = false): Promise<CmsLookups> {
	if (cmsLookupsCache && !force) return cmsLookupsCache;
	cmsLookupsCache = await get<CmsLookups>('/api/v1/ops/cms/lookups');
	return cmsLookupsCache;
}

export function uploadCmsMedia(file: File, altText = ''): Promise<CmsMedia> {
	return upload<CmsMedia>('/api/v1/ops/cms/media', file, { alt_text: altText });
}

export function fetchCmsPages(params: QueryParams = {}): Promise<Paged<CmsPageListItem>> {
	return get<Paged<CmsPageListItem>>('/api/v1/ops/cms/pages', params);
}

export function fetchCmsPage(id: number | string): Promise<CmsPageDetail> {
	return get<CmsPageDetail>(`/api/v1/ops/cms/pages/${id}`);
}

export function createCmsPage(payload: CmsPageIn): Promise<CmsPageDetail> {
	return post<CmsPageDetail>('/api/v1/ops/cms/pages', payload);
}

export function updateCmsPage(id: number | string, payload: CmsPageIn): Promise<CmsPageDetail> {
	return patch<CmsPageDetail>(`/api/v1/ops/cms/pages/${id}`, payload);
}

export function uploadCmsPageHero(id: number | string, languageCode: string, file: File): Promise<CmsPageDetail> {
	return upload<CmsPageDetail>(`/api/v1/ops/cms/pages/${id}/hero`, file, { language_code: languageCode });
}

export function fetchBlogPosts(params: QueryParams = {}): Promise<Paged<BlogPostListItem>> {
	return get<Paged<BlogPostListItem>>('/api/v1/ops/cms/blog/posts', params);
}

export function fetchBlogPost(id: number | string): Promise<BlogPostDetail> {
	return get<BlogPostDetail>(`/api/v1/ops/cms/blog/posts/${id}`);
}

export function createBlogPost(payload: BlogPostIn): Promise<BlogPostDetail> {
	return post<BlogPostDetail>('/api/v1/ops/cms/blog/posts', payload);
}

export function updateBlogPost(id: number | string, payload: BlogPostIn): Promise<BlogPostDetail> {
	return patch<BlogPostDetail>(`/api/v1/ops/cms/blog/posts/${id}`, payload);
}

export function deleteBlogPost(id: number | string): Promise<{ ok: boolean }> {
	return request<{ ok: boolean }>(`/api/v1/ops/cms/blog/posts/${id}`, { method: 'DELETE' });
}

export function uploadBlogCover(id: number | string, file: File): Promise<BlogPostDetail> {
	return upload<BlogPostDetail>(`/api/v1/ops/cms/blog/posts/${id}/cover`, file);
}

export function fetchBlogCategories(): Promise<BlogCategory[]> {
	return get<BlogCategory[]>('/api/v1/ops/cms/blog/categories');
}

export function saveBlogCategory(id: number | null, payload: BlogCategoryIn): Promise<BlogCategory> {
	return id
		? patch<BlogCategory>(`/api/v1/ops/cms/blog/categories/${id}`, payload)
		: post<BlogCategory>('/api/v1/ops/cms/blog/categories', payload);
}

// --- Promo juosta (cms.PromoMessage) ---

export type PromoTranslation = { language_code: string; text: string };
export type PromoState = 'active' | 'scheduled' | 'expired' | 'off';

export type PromoMessage = {
	id: number;
	shop_id: number | null;
	link_url: string;
	open_new_tab: boolean;
	starts_at: string | null;
	ends_at: string | null;
	sort_order: number;
	is_active: boolean;
	state: PromoState;
	translations: PromoTranslation[];
};

export type PromoMessageIn = Omit<PromoMessage, 'id' | 'state'>;
export type PromoShop = { id: number | null; code: string; name: string; languages: string[] };

export function fetchPromoMessages(): Promise<{ shops: PromoShop[]; results: PromoMessage[] }> {
	return get('/api/v1/ops/cms/promo-messages');
}

export function savePromoMessage(id: number | null, payload: PromoMessageIn): Promise<PromoMessage> {
	return id
		? patch<PromoMessage>(`/api/v1/ops/cms/promo-messages/${id}`, payload)
		: post<PromoMessage>('/api/v1/ops/cms/promo-messages', payload);
}

export function setPromoMessageActive(id: number, isActive: boolean): Promise<PromoMessage> {
	return patch<PromoMessage>(`/api/v1/ops/cms/promo-messages/${id}/active`, { is_active: isActive });
}

export function deletePromoMessage(id: number): Promise<{ ok: boolean }> {
	return request<{ ok: boolean }>(`/api/v1/ops/cms/promo-messages/${id}`, { method: 'DELETE' });
}

// --- Kolekcijos (catalog.ProductGroup) ---

export type ProductGroupTranslation = { language_code: string; name: string; description: string };

export type ProductGroup = {
	id: number;
	code: string;
	name: string;
	description: string;
	is_active: boolean;
	hero_image: string;
	hero_image_url: string;
	hero_image_alt: string;
	product_count: number;
	translations: ProductGroupTranslation[];
};

export type ProductGroupIn = {
	code: string;
	name: string;
	description: string;
	is_active: boolean;
	hero_image_url: string;
	hero_image_alt: string;
	remove_hero_image: boolean;
	translations: ProductGroupTranslation[];
};

export function fetchProductGroups(): Promise<ProductGroup[]> {
	return get<ProductGroup[]>('/api/v1/ops/catalog/product-groups');
}

export function fetchProductGroup(id: number | string): Promise<ProductGroup> {
	return get<ProductGroup>(`/api/v1/ops/catalog/product-groups/${id}`);
}

export function saveProductGroup(id: number | null, payload: ProductGroupIn): Promise<ProductGroup> {
	return id
		? patch<ProductGroup>(`/api/v1/ops/catalog/product-groups/${id}`, payload)
		: post<ProductGroup>('/api/v1/ops/catalog/product-groups', payload);
}

export function uploadProductGroupHero(id: number | string, file: File): Promise<ProductGroup> {
	return upload<ProductGroup>(`/api/v1/ops/catalog/product-groups/${id}/hero`, file);
}

export type CategoryTranslation = {
	language_code: string;
	name: string;
	slug: string;
	description: string;
	seo_title: string;
	seo_description: string;
	seo_keywords: string;
};

export type CategoryImageKind = 'hero' | 'card' | 'menu_icon';

export type CategoryRow = {
	id: number;
	parent_id: number | null;
	level: number;
	name: string;
	slug: string;
	is_active: boolean;
	product_count: number;
	thumbnail: string;
	languages: string[];
};

export type CategoryIn = {
	name: string;
	slug: string;
	parent_id: number | null;
	description: string;
	is_active: boolean;
	list_template: string;
	locker_excluded: boolean;
	seo_title: string;
	seo_description: string;
	seo_keywords: string;
	hero_image_url: string;
	hero_image_alt: string;
	card_image_url: string;
	card_image_alt: string;
	menu_icon_url: string;
	menu_icon_alt: string;
	remove_images: CategoryImageKind[];
	translations: CategoryTranslation[];
};

export type CategoryDetail = Omit<CategoryIn, 'remove_images'> & {
	id: number;
	level: number;
	hero_image: string;
	card_image: string;
	menu_icon: string;
	product_count: number;
};

export function fetchCategories(): Promise<CategoryRow[]> {
	return get<CategoryRow[]>('/api/v1/ops/catalog/categories');
}

export function fetchCategory(id: number | string): Promise<CategoryDetail> {
	return get<CategoryDetail>(`/api/v1/ops/catalog/categories/${id}`);
}

export function saveCategory(id: number | null, payload: CategoryIn): Promise<CategoryDetail> {
	return id
		? patch<CategoryDetail>(`/api/v1/ops/catalog/categories/${id}`, payload)
		: post<CategoryDetail>('/api/v1/ops/catalog/categories', payload);
}

export function uploadCategoryImage(id: number, kind: CategoryImageKind, file: File): Promise<CategoryDetail> {
	return upload<CategoryDetail>(`/api/v1/ops/catalog/categories/${id}/image`, file, { kind });
}

export type ActivityTranslation = {
	language_code: string;
	name: string;
	short_description: string;
	content_json: TiptapDoc | null;
	seo_title: string;
	seo_description: string;
};

export type ActivityIn = {
	code: string;
	name: string;
	parent_id: number | null;
	short_description: string;
	content_json: TiptapDoc | null;
	image_alt: string;
	seo_title: string;
	seo_description: string;
	sort_order: number;
	is_active: boolean;
	min_products: number;
	remove_image: boolean;
	translations: ActivityTranslation[];
};

export type ActivityDetail = Omit<ActivityIn, 'remove_image'> & {
	id: number;
	image: string;
	product_count: number;
	languages: string[];
};

export function fetchActivities(): Promise<ActivityDetail[]> {
	return get<ActivityDetail[]>('/api/v1/ops/catalog/activities');
}

export function fetchActivity(id: number | string): Promise<ActivityDetail> {
	return get<ActivityDetail>(`/api/v1/ops/catalog/activities/${id}`);
}

export function saveActivity(id: number | null, payload: ActivityIn): Promise<ActivityDetail> {
	return id
		? patch<ActivityDetail>(`/api/v1/ops/catalog/activities/${id}`, payload)
		: post<ActivityDetail>('/api/v1/ops/catalog/activities', payload);
}

export function uploadActivityImage(id: number, file: File): Promise<ActivityDetail> {
	return upload<ActivityDetail>(`/api/v1/ops/catalog/activities/${id}/image`, file);
}

// --- Užsakymai tiekėjams (PO) ---

export type OpsDemandOrder = {
	order_id: number;
	order_line_id: number;
	qty: number;
	route: string;
	paid_at: string;
};

export type OpsToOrderItem = {
	variant_id: number | null;
	sku: string;
	name: string;
	supplier_code: string;
	order_code: string;
	barcode: string;
	trade_pack_qty: number | null;
	unit_cost_eur: string | null;
	qty_needed: number;
	search_url: string;
	orders: OpsDemandOrder[];
};

export type OpsToOrderGroup = {
	warehouse_id: number | null;
	warehouse_code: string;
	warehouse_name: string;
	supplier_search_url: string;
	items_count: number;
	qty_total: number;
	copy_text: string;
	cart_po_id: number | null;
	cart_po_number: string;
	cart_lines_count: number;
	cart_created_at: string;
	items: OpsToOrderItem[];
};

export type OpsPODemand = {
	order_id: number;
	order_line_id: number;
	qty: number;
	qty_received: number;
};

export type OpsPOLine = {
	id: number;
	variant_id: number;
	sku: string;
	name: string;
	supplier_code: string;
	order_code: string;
	barcode: string;
	pack_barcode: string;
	trade_pack_qty: number | null;
	qty_ordered: number;
	qty_received: number;
	qty_for_orders: number;
	qty_for_stock: number;
	unit_cost_eur: string | null;
	search_url: string;
	demands: OpsPODemand[];
};

export type OpsPurchaseOrder = {
	id: number;
	number: string;
	status: string;
	warehouse_id: number;
	warehouse_code: string;
	warehouse_name: string;
	supplier_reference: string;
	expected_date: string;
	is_overdue: boolean;
	notes: string;
	ordered_at: string;
	received_at: string;
	cancelled_at: string;
	created_at: string;
	lines_count: number;
	qty_ordered: number;
	qty_received: number;
	total_cost_eur: string | null;
	order_ids: number[];
	copy_text: string;
	lines: OpsPOLine[];
};

export type OpsPOReceipt = {
	purchase_order: OpsPurchaseOrder;
	line_id: number | null;
	qty: number;
	allocated: { order_id: number; order_line_id: number; sku: string; qty: number }[];
	to_stock: { sku: string; qty: number; warehouse_code: string }[];
};

export function fetchToOrder(params: QueryParams = {}): Promise<{ groups: OpsToOrderGroup[] }> {
	return get('/api/v1/ops/purchasing/to-order', params);
}

// Į tiekėjo krepšelį (atvirą PO juodraštį; sukuriamas, jei nėra).
export function addToSupplierCart(payload: {
	warehouse_id: number;
	variant_ids?: number[] | null;
	order_line_ids?: number[] | null;
}): Promise<OpsPurchaseOrder> {
	return post('/api/v1/ops/purchasing/cart', payload);
}

export function fetchPurchaseOrders(params: QueryParams = {}): Promise<Paged<OpsPurchaseOrder>> {
	return get('/api/v1/ops/purchase-orders', params);
}

export function fetchPurchaseOrder(id: number | string): Promise<OpsPurchaseOrder> {
	return get(`/api/v1/ops/purchase-orders/${id}`);
}

export function createPurchaseOrder(payload: {
	warehouse_id: number;
	lines?: { variant_id: number; qty?: number | null; unit_cost_eur?: string | null }[] | null;
	link_demand?: boolean;
	supplier_reference?: string;
	expected_date?: string | null;
	notes?: string;
}): Promise<OpsPurchaseOrder> {
	return post('/api/v1/ops/purchase-orders', payload);
}

export function updatePurchaseOrder(
	id: number | string,
	payload: {
		supplier_reference?: string;
		expected_date?: string | null;
		clear_expected_date?: boolean;
		notes?: string;
	}
): Promise<OpsPurchaseOrder> {
	return patch(`/api/v1/ops/purchase-orders/${id}`, payload);
}

export function addPurchaseOrderLine(
	id: number | string,
	payload: { variant_id: number; qty: number; unit_cost_eur?: string | null }
): Promise<OpsPurchaseOrder> {
	return post(`/api/v1/ops/purchase-orders/${id}/lines`, payload);
}

export function updatePurchaseOrderLine(
	id: number | string,
	lineId: number,
	payload: { qty?: number; unit_cost_eur?: string | null; clear_unit_cost?: boolean }
): Promise<OpsPurchaseOrder> {
	return patch(`/api/v1/ops/purchase-orders/${id}/lines/${lineId}`, payload);
}

export function purchaseOrderAction(
	id: number | string,
	action: 'mark-ordered' | 'cancel',
	payload: { supplier_reference?: string; expected_date?: string | null } = {}
): Promise<OpsPurchaseOrder> {
	return post(`/api/v1/ops/purchase-orders/${id}/actions/${action}`, payload);
}

export function receivePurchaseOrder(
	id: number | string,
	payload: { lines: { line_id: number; qty: number }[]; receive_warehouse_id?: number | null; note?: string }
): Promise<OpsPOReceipt> {
	return post(`/api/v1/ops/purchase-orders/${id}/receive`, payload);
}

export function scanPurchaseOrder(
	id: number | string,
	payload: { code: string; qty?: number; receive_warehouse_id?: number | null }
): Promise<OpsPOReceipt> {
	return post(`/api/v1/ops/purchase-orders/${id}/scan`, payload);
}

// --- Klientų laiškai ---

export type OpsEmailTemplate = { key: string; title: string; languages: string[] };

export type OpsEmailPreview = {
	key: string;
	language_code: string;
	subject: string;
	body_html: string;
	body_text: string;
};

export function fetchEmailTemplates(): Promise<OpsEmailTemplate[]> {
	return get('/api/v1/ops/emails');
}

export function fetchEmailPreview(key: string, languageCode: string): Promise<OpsEmailPreview> {
	return get(`/api/v1/ops/emails/${encodeURIComponent(key)}/preview`, { language_code: languageCode });
}

export function sendTestEmail(
	key: string,
	payload: { language_code: string; to_email?: string }
): Promise<{ ok: boolean; to_email: string; outbound_id: number | null }> {
	return post(`/api/v1/ops/emails/${encodeURIComponent(key)}/test`, payload);
}

// --- Nuolaidos: kuponai ir akcijos (sumos be PVM) ---

export type PromoStatus = 'active' | 'scheduled' | 'expired' | 'disabled' | 'used_up';

export type OpsPromoLookupOption = { id: number; code: string; name: string };

export type OpsPromoLookups = {
	shops: OpsPromoLookupOption[];
	channels: OpsPromoLookupOption[];
	customer_groups: OpsPromoLookupOption[];
	shipping_methods: OpsPromoLookupOption[];
};

export type OpsCoupon = {
	id: number;
	code: string;
	name: string;
	status: PromoStatus;
	status_label: string;
	is_active: boolean;
	percent_off: number | null;
	amount_off_net_eur: string | null;
	apply_on_discounted_items: boolean;
	free_shipping: boolean;
	free_shipping_method_ids: number[];
	usage_limit_total: number | null;
	usage_limit_per_user: number | null;
	times_redeemed: number;
	start_at: string;
	end_at: string;
	created_at: string;
	updated_at: string;
};

export type OpsCouponRedemption = {
	order_id: number;
	order_status: string;
	payment_status: string;
	customer_email: string;
	order_total_gross: string;
	created_at: string;
};

export type OpsCouponDetail = OpsCoupon & { redemptions: OpsCouponRedemption[] };

export type OpsCouponPayload = Partial<{
	code: string;
	name: string;
	is_active: boolean;
	percent_off: number | null;
	amount_off_net_eur: string | null;
	apply_on_discounted_items: boolean;
	free_shipping: boolean;
	free_shipping_method_ids: number[];
	usage_limit_total: number | null;
	usage_limit_per_user: number | null;
	start_at: string | null;
	end_at: string | null;
}>;

export type PromoConditionKind = 'category' | 'brand' | 'product' | 'variant' | 'product_group' | 'feature_value';

export type OpsPromoCondition = { kind: PromoConditionKind; target_id: number; kind_label?: string; label?: string };

export type OpsPromoGroup = { conditions: OpsPromoCondition[] };

export type OpsPromoRule = {
	id: number;
	name: string;
	status: PromoStatus;
	status_label: string;
	is_active: boolean;
	priority: number;
	percent_off: number | null;
	amount_off_net_eur: string | null;
	start_at: string;
	end_at: string;
	shop_id: number | null;
	shop_name: string;
	channel_ids: number[];
	customer_group_ids: number[];
	customer_group_names: string[];
	groups: OpsPromoGroup[];
	created_at: string;
	updated_at: string;
};

export type OpsPromoRulePayload = Partial<{
	name: string;
	is_active: boolean;
	priority: number;
	percent_off: number | null;
	amount_off_net_eur: string | null;
	start_at: string | null;
	end_at: string | null;
	shop_id: number | null;
	channel_ids: number[];
	customer_group_ids: number[];
	groups: { conditions: { kind: PromoConditionKind; target_id: number }[] }[];
}>;

export function fetchPromoLookups(): Promise<OpsPromoLookups> {
	return get<OpsPromoLookups>('/api/v1/ops/promotions/lookups');
}

export function fetchCoupons(params: QueryParams = {}): Promise<Paged<OpsCoupon>> {
	return get<Paged<OpsCoupon>>('/api/v1/ops/promotions/coupons', params);
}

export function fetchCoupon(couponId: number | string): Promise<OpsCouponDetail> {
	return get<OpsCouponDetail>(`/api/v1/ops/promotions/coupons/${couponId}`);
}

export function createCoupon(payload: OpsCouponPayload): Promise<OpsCouponDetail> {
	return post<OpsCouponDetail>('/api/v1/ops/promotions/coupons', payload);
}

export function updateCoupon(couponId: number | string, payload: OpsCouponPayload): Promise<OpsCouponDetail> {
	return patch<OpsCouponDetail>(`/api/v1/ops/promotions/coupons/${couponId}`, payload);
}

export function deleteCoupon(couponId: number | string) {
	return request(`/api/v1/ops/promotions/coupons/${couponId}`, { method: 'DELETE' });
}

export function fetchPromoRules(params: QueryParams = {}): Promise<Paged<OpsPromoRule>> {
	return get<Paged<OpsPromoRule>>('/api/v1/ops/promotions/rules', params);
}

export function fetchPromoRule(ruleId: number | string): Promise<OpsPromoRule> {
	return get<OpsPromoRule>(`/api/v1/ops/promotions/rules/${ruleId}`);
}

export function createPromoRule(payload: OpsPromoRulePayload): Promise<OpsPromoRule> {
	return post<OpsPromoRule>('/api/v1/ops/promotions/rules', payload);
}

export function updatePromoRule(ruleId: number | string, payload: OpsPromoRulePayload): Promise<OpsPromoRule> {
	return patch<OpsPromoRule>(`/api/v1/ops/promotions/rules/${ruleId}`, payload);
}

export function deletePromoRule(ruleId: number | string) {
	return request(`/api/v1/ops/promotions/rules/${ruleId}`, { method: 'DELETE' });
}

// --- GPSR: gamintojai, atsakingi asmenys ES, saugos tekstai (catalog/compliance_ops.py) ---

export type GpsrMissing = 'address' | 'contact' | 'country' | 'responsible_person';

export type Manufacturer = {
	id: number;
	name: string;
	slug: string;
	is_active: boolean;
	products_count: number;
	manufacturer_name: string;
	manufacturer_address: string;
	manufacturer_country: string;
	manufacturer_email: string;
	manufacturer_url: string;
	responsible_person_id: number | null;
	responsible_person_name: string;
	missing: GpsrMissing[];
};

export type ManufacturerIn = Partial<
	Pick<
		Manufacturer,
		| 'manufacturer_name'
		| 'manufacturer_address'
		| 'manufacturer_country'
		| 'manufacturer_email'
		| 'manufacturer_url'
		| 'responsible_person_id'
	>
>;

export type ResponsiblePerson = {
	id: number;
	name: string;
	address: string;
	country_code: string;
	email: string;
	phone: string;
	website: string;
	brands_count: number;
	products_count: number;
};

export type ResponsiblePersonIn = Omit<ResponsiblePerson, 'id' | 'brands_count' | 'products_count'>;

export type SafetyTranslation = { language_code: string; text: string; is_manual: boolean };

export type SafetyText = {
	source_hash: string;
	kind: string;
	text: string;
	products_count: number;
	translations: SafetyTranslation[];
	missing_languages: string[];
};

export function fetchManufacturers(params: { q?: string; missing?: boolean } = {}): Promise<Manufacturer[]> {
	const qs = new URLSearchParams();
	if (params.q) qs.set('q', params.q);
	if (params.missing) qs.set('missing', 'true');
	return get(`/api/v1/ops/catalog/manufacturers${qs.size ? `?${qs}` : ''}`);
}

export function saveManufacturer(id: number, payload: ManufacturerIn): Promise<Manufacturer> {
	return patch<Manufacturer>(`/api/v1/ops/catalog/manufacturers/${id}`, payload);
}

export function fetchResponsiblePersons(): Promise<ResponsiblePerson[]> {
	return get('/api/v1/ops/catalog/responsible-persons');
}

export function saveResponsiblePerson(id: number | null, payload: ResponsiblePersonIn): Promise<ResponsiblePerson> {
	return id
		? patch<ResponsiblePerson>(`/api/v1/ops/catalog/responsible-persons/${id}`, payload)
		: post<ResponsiblePerson>('/api/v1/ops/catalog/responsible-persons', payload);
}

export function deleteResponsiblePerson(id: number): Promise<{ ok: boolean }> {
	return request<{ ok: boolean }>(`/api/v1/ops/catalog/responsible-persons/${id}`, { method: 'DELETE' });
}

export function fetchSafetyTexts(missing = false): Promise<SafetyText[]> {
	return get(`/api/v1/ops/catalog/safety-texts${missing ? '?missing=true' : ''}`);
}

export function saveSafetyText(
	hash: string,
	translations: { language_code: string; text: string }[]
): Promise<SafetyText> {
	return patch<SafetyText>(`/api/v1/ops/catalog/safety-texts/${hash}`, { translations });
}

export function translateSafetyTexts(): Promise<{ queued: boolean }> {
	return post<{ queued: boolean }>('/api/v1/ops/catalog/safety-texts/translate', {});
}

// --- Nuoma (rentals) ---
export type RentalSettings = {
	shop_id: number;
	is_enabled: boolean;
	open_time: string;
	close_time: string;
	working_weekdays: number[];
	slot_minutes: number;
	hold_minutes: number;
	min_lead_minutes: number;
	max_advance_days: number;
	pickup_address: string;
	staff_email: string;
};
export type RentalSettingsIn = Omit<RentalSettings, 'shop_id'>;
export type RentalUnitStatus = 'active' | 'maintenance' | 'retired';
export type RentalUnit = {
	id: number;
	item_id: number;
	label: string;
	serial_number: string;
	status: RentalUnitStatus;
	status_label: string;
	notes: string;
	item_name?: string;
	future_bookings?: number;
};
export type RentalPrice = { days: number; price_gross: string };
export type RentalImage = { id: number; url: string; alt_text: string; sort_order: number };
export type RentalSpec = { name: string; value: string };
export type RentalItemRow = {
	id: number;
	shop_id: number;
	slug: string;
	name: string;
	is_active: boolean;
	sort_order: number;
	deposit_gross: string;
	image_url: string;
	prices: RentalPrice[];
	units: RentalUnit[];
};
export type RentalItem = RentalItemRow & {
	short_description: string;
	description: string;
	specs: RentalSpec[];
	images: RentalImage[];
	extra_day_gross: string | null;
	min_days: number;
	max_days: number;
	buffer_minutes: number;
	seo_title: string;
	seo_description: string;
	source_product: { id: number; name: string; sku: string; slug: string; is_active: boolean } | null;
	copied_images?: number;
};
export type RentalItemIn = {
	name: string;
	slug: string;
	short_description: string;
	description: string;
	specs: RentalSpec[];
	deposit_gross: string;
	min_days: number;
	max_days: number;
	buffer_minutes: number;
	is_active: boolean;
	sort_order: number;
	seo_title: string;
	seo_description: string;
	source_product_id: number | null;
};
export type RentalBookingStatus = 'pending' | 'confirmed' | 'picked_up' | 'returned' | 'cancelled';
export type RentalEvent = { kind: string; message: string; payload: Record<string, unknown>; user_email: string; created_at: string };
export type RentalBooking = {
	id: number;
	status: RentalBookingStatus;
	status_label: string;
	source: 'web' | 'admin';
	item: { id: number; name: string };
	unit: { id: number; label: string };
	pickup_at: string;
	return_at: string;
	blocked_until: string;
	days: number;
	price_gross: string;
	payment_choice: string;
	prepay_gross: string;
	paid_gross: string;
	balance_due_gross: string;
	deposit_gross: string;
	deposit_status: string;
	deposit_status_label: string;
	deposit_retained_gross: string;
	customer_name: string;
	customer_email: string;
	customer_phone: string;
	customer_notes: string;
	staff_notes: string;
	damage_notes: string;
	order_id: number | null;
	order_status: string | null;
	payment_status: string | null;
	hold_expires_at: string | null;
	picked_up_at: string | null;
	returned_at: string | null;
	cancelled_at: string | null;
	cancel_reason: string;
	created_at: string;
	events?: RentalEvent[];
};
export type RentalCalendar = {
	date_from: string;
	date_to: string;
	closed_dates: string[];
	units: RentalUnit[];
	bookings: RentalBooking[];
};
export type RentalBlackout = { id: number; starts_on: string; ends_on: string; reason: string };
export type RentalQuote = {
	available: boolean;
	unit_id: number | null;
	days: number;
	price_gross: string;
	min_prepay_gross: string;
	deposit_gross: string;
};

function put<T>(path: string, body?: unknown): Promise<T> {
	return request<T>(path, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
}

const R = '/api/v1/ops/rentals';

export const fetchRentalSettings = (shopId: number) => get<RentalSettings>(`${R}/settings`, { shop_id: shopId });
export const saveRentalSettings = (shopId: number, payload: RentalSettingsIn) =>
	put<RentalSettings>(`${R}/settings?shop_id=${shopId}`, payload);
export const fetchRentalItems = (shopId: number) => get<RentalItemRow[]>(`${R}/items`, { shop_id: shopId });
export const fetchRentalItem = (id: number | string) => get<RentalItem>(`${R}/items/${id}`);
export const createRentalItem = (shopId: number, payload: RentalItemIn) =>
	post<RentalItem>(`${R}/items?shop_id=${shopId}`, payload);
export const saveRentalItem = (id: number, payload: RentalItemIn) => put<RentalItem>(`${R}/items/${id}`, payload);
export const saveRentalPrices = (id: number, prices: RentalPrice[], extraDayGross: string | null) =>
	put<RentalItem>(`${R}/items/${id}/prices`, { prices, extra_day_gross: extraDayGross });
export const copyRentalFromProduct = (id: number, productId: number, text: boolean, images: boolean) =>
	post<RentalItem>(`${R}/items/${id}/copy-from-product`, { product_id: productId, text, images });
export function uploadRentalImage(id: number, file: File, altText = ''): Promise<RentalImage> {
	const fd = new FormData();
	fd.append('file', file);
	return request<RentalImage>(`${R}/items/${id}/images${toQueryString({ alt_text: altText })}`, { method: 'POST', body: fd });
}
export const saveRentalImage = (id: number, altText: string, sortOrder: number) =>
	put<RentalImage>(`${R}/images/${id}`, { alt_text: altText, sort_order: sortOrder });
export const deleteRentalImage = (id: number) => request<{ ok: boolean }>(`${R}/images/${id}`, { method: 'DELETE' });
export type RentalUnitIn = { label: string; serial_number: string; status: RentalUnitStatus; notes: string };
export const createRentalUnit = (itemId: number, payload: RentalUnitIn) => post<RentalUnit>(`${R}/items/${itemId}/units`, payload);
export const saveRentalUnit = (id: number, payload: RentalUnitIn) => put<RentalUnit>(`${R}/units/${id}`, payload);
export const deleteRentalUnit = (id: number) => request<{ ok: boolean }>(`${R}/units/${id}`, { method: 'DELETE' });
export const fetchRentalBlackouts = (shopId: number) => get<RentalBlackout[]>(`${R}/blackouts`, { shop_id: shopId });
export const createRentalBlackout = (shopId: number, payload: Omit<RentalBlackout, 'id'>) =>
	post<RentalBlackout>(`${R}/blackouts?shop_id=${shopId}`, payload);
export const deleteRentalBlackout = (id: number) => request<{ ok: boolean }>(`${R}/blackouts/${id}`, { method: 'DELETE' });
export const fetchRentalCalendar = (shopId: number, dateFrom: string, dateTo: string) =>
	get<RentalCalendar>(`${R}/calendar`, { shop_id: shopId, date_from: dateFrom, date_to: dateTo });
export const fetchRentalBookings = (shopId: number, params: QueryParams = {}) =>
	get<RentalBooking[]>(`${R}/bookings`, { shop_id: shopId, ...params });
export const fetchRentalBooking = (id: number) => get<RentalBooking>(`${R}/bookings/${id}`);
export const quoteRental = (payload: { item_id: number; pickup_at: string; return_at: string; unit_id?: number | null }) =>
	post<RentalQuote>(`${R}/quote`, payload);
export const createRentalBooking = (payload: {
	item_id: number;
	unit_id: number | null;
	pickup_at: string;
	return_at: string;
	email: string;
	full_name: string;
	phone: string;
	notes: string;
	staff_notes: string;
}) => post<RentalBooking>(`${R}/bookings`, payload);
export const rentalPickup = (id: number, payload: { deposit_received: boolean; balance_collected: boolean; notes: string }) =>
	post<RentalBooking>(`${R}/bookings/${id}/pickup`, payload);
export const rentalReturn = (id: number, payload: { balance_collected: boolean; damage_notes: string; deposit_retained_gross: string }) =>
	post<RentalBooking>(`${R}/bookings/${id}/return`, payload);
export const rentalExtend = (id: number, returnAt: string) => post<RentalBooking>(`${R}/bookings/${id}/extend`, { return_at: returnAt });
export const rentalCancel = (id: number, reason: string) => post<RentalBooking>(`${R}/bookings/${id}/cancel`, { reason });
export const rentalNote = (id: number, text: string) => post<RentalBooking>(`${R}/bookings/${id}/note`, { text });
