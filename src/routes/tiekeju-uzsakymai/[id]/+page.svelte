<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page as routePage } from '$app/state';
	import { ArrowLeft, Ban, ClipboardCopy, ExternalLink, PackageCheck, ScanBarcode, Send } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import CopyText from '#lib/components/CopyText.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import VariantSearch from '#lib/components/VariantSearch.svelte';
	import {
		addPurchaseOrderLine,
		ApiError,
		fetchPurchaseOrder,
		fetchWarehouses,
		purchaseOrderAction,
		receivePurchaseOrder,
		scanPurchaseOrder,
		updatePurchaseOrder,
		updatePurchaseOrderLine,
		type OpsPOReceipt,
		type OpsPurchaseOrder,
		type OpsVariantPicker,
		type OpsWarehouse
	} from '#lib/api/client';
	import { formatDate, formatDateTime, formatMoney } from '#lib/format';
	import { purchaseOrderStatusLabel } from '#lib/labels';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const RECEIVE_WH_KEY = 'po_receive_warehouse_id';
	const OPEN = ['draft', 'ordered', 'partially_received'];

	const poId = $derived(routePage.params.id ?? '');

	let po = $state<OpsPurchaseOrder | null>(null);
	let loading = $state(true);
	let busy = $state(false);

	let reference = $state('');
	let expectedDate = $state('');
	let notes = $state('');

	let qtyEdits = $state<Record<number, string>>({});
	let receiveQty = $state<Record<number, string>>({});

	let localWarehouses = $state<OpsWarehouse[]>([]);
	let receiveWhId = $state<number | null>(null);
	let scanCode = $state('');
	let scanInput = $state<HTMLInputElement | null>(null);
	let scanLog = $state<{ ok: boolean; text: string }[]>([]);

	const open = $derived(!!po && OPEN.includes(po.status));
	const canCancel = $derived(!!po && ['draft', 'ordered'].includes(po.status) && po.qty_received === 0);
	const status = $derived(purchaseOrderStatusLabel(po?.status ?? ''));
	// Krepšelis = juodraštis su klientų užsakymais; atsargų juodraštis – ne.
	const isCart = $derived(po?.status === 'draft' && po.order_ids.length > 0);
	const cartAgeDays = (iso: string) =>
		Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
	const receiveTotal = $derived(
		Object.values(receiveQty).reduce((s, v) => s + (Number.parseInt(v, 10) || 0), 0)
	);

	// info/receive = ar perrašyti formos laukus (tik kai jie ką tik išsaugoti / įkelti).
	function apply(next: OpsPurchaseOrder, reset: { info?: boolean; receive?: boolean } = {}) {
		po = next;
		if (reset.info) {
			reference = next.supplier_reference;
			expectedDate = next.expected_date;
			notes = next.notes;
		}
		qtyEdits = Object.fromEntries(next.lines.map((l) => [l.id, String(l.qty_ordered)]));
		receiveQty = Object.fromEntries(
			next.lines.map((l) => [l.id, reset.receive ? '' : (receiveQty[l.id] ?? '')])
		);
	}

	function errorText(e: unknown, fallback: string) {
		return e instanceof ApiError ? e.message : fallback;
	}

	async function load() {
		loading = true;
		try {
			apply(await fetchPurchaseOrder(poId), { info: true, receive: true });
		} catch (e) {
			pushToast('error', errorText(e, 'Nepavyko įkelti užsakymo.'));
		} finally {
			loading = false;
		}
	}

	async function run(
		fn: () => Promise<OpsPurchaseOrder>,
		okText: string,
		reset: { info?: boolean; receive?: boolean } = {}
	) {
		if (busy) return;
		busy = true;
		try {
			apply(await fn(), reset);
			if (okText) pushToast('success', okText);
		} catch (e) {
			pushToast('error', errorText(e, 'Veiksmas nepavyko.'));
		} finally {
			busy = false;
		}
	}

	const saveInfo = () =>
		run(
			() =>
				updatePurchaseOrder(poId, {
					supplier_reference: reference,
					notes,
					...(expectedDate ? { expected_date: expectedDate } : { clear_expected_date: true })
				}),
			'Išsaugota',
			{ info: true }
		);

	// Pirma išsaugomi visi kortelės laukai (ir išvalyta data), tada keičiama būsena.
	const markOrdered = () =>
		run(
			async () => {
				await updatePurchaseOrder(poId, {
					supplier_reference: reference,
					notes,
					...(expectedDate ? { expected_date: expectedDate } : { clear_expected_date: true })
				});
				return purchaseOrderAction(poId, 'mark-ordered');
			},
			'Užsakymas tiekėjui paleistas',
			{ info: true }
		);

	function cancelPo() {
		if (!confirm('Atšaukti užsakymą tiekėjui? Klientų užsakymai grįš į „Reikia užsakyti“.')) return;
		void run(() => purchaseOrderAction(poId, 'cancel'), 'Užsakymas atšauktas');
	}

	function saveQty(lineId: number, current: number) {
		const qty = Number.parseInt(qtyEdits[lineId] ?? '', 10);
		if (!Number.isFinite(qty) || qty < 0 || qty === current) {
			qtyEdits[lineId] = String(current);
			return;
		}
		void run(() => updatePurchaseOrderLine(poId, lineId, { qty }), qty === 0 ? 'Eilutė pašalinta' : '');
	}

	const addLine = (v: OpsVariantPicker) =>
		run(() => addPurchaseOrderLine(poId, { variant_id: v.variant_id, qty: 1 }), `Pridėta ${v.sku}`);

	function receiptText(r: OpsPOReceipt): string {
		const parts = [
			...r.allocated.map((a) => `#${a.order_id} × ${a.qty}`),
			...r.to_stock.map((s) => `į sandėlį ${s.warehouse_code} × ${s.qty}`)
		];
		return parts.join(', ');
	}

	function rememberWarehouse() {
		if (receiveWhId == null) return;
		try {
			localStorage.setItem(RECEIVE_WH_KEY, String(receiveWhId));
		} catch {
			// naršyklė neleidžia saugoti – priėmimas vis tiek įvyko
		}
	}

	async function receiveManual() {
		if (busy) return;
		const lines = Object.entries(receiveQty)
			.map(([id, v]) => ({ line_id: Number(id), qty: Number.parseInt(v, 10) || 0 }))
			.filter((l) => l.qty > 0);
		if (!lines.length) {
			pushToast('error', 'Įveskite atvykusius kiekius.');
			return;
		}
		busy = true;
		try {
			const r = await receivePurchaseOrder(poId, { lines, receive_warehouse_id: receiveWhId });
			rememberWarehouse();
			apply(r.purchase_order, { receive: true });
			pushToast('success', `Priimta: ${receiptText(r)}`, 8000);
		} catch (e) {
			pushToast('error', errorText(e, 'Priimti nepavyko.'));
		} finally {
			busy = false;
		}
	}

	// Skeneris gali siųsti kodus greičiau nei atsako API – kodai eilėje, apdorojami po vieną.
	// Kiekvienas kodas eilėje saugo PO ir sandėlį, galiojusius nuskenavimo metu.
	type QueuedScan = { poId: string; code: string; whId: number | null };
	const scanQueue: QueuedScan[] = [];
	let scanning = false;

	function scan() {
		const code = scanCode.trim();
		scanCode = '';
		if (!code) return;
		scanQueue.push({ poId, code, whId: receiveWhId });
		void drainScans();
	}

	async function drainScans() {
		if (scanning) return;
		scanning = true;
		while (scanQueue.length) {
			const { poId: scanPoId, code, whId } = scanQueue.shift() as QueuedScan;
			try {
				const r = await scanPurchaseOrder(scanPoId, { code, receive_warehouse_id: whId });
				rememberWarehouse();
				if (scanPoId !== poId) continue;
				apply(r.purchase_order);
				const line = r.purchase_order.lines.find((l) => l.id === r.line_id);
				scanLog = [{ ok: true, text: `${line?.sku ?? code} +${r.qty} → ${receiptText(r)}` }, ...scanLog].slice(0, 20);
			} catch (e) {
				if (scanPoId !== poId) {
					pushToast('error', `PO ${scanPoId}, ${code}: ${errorText(e, 'nepavyko')}`);
					continue;
				}
				scanLog = [{ ok: false, text: `${code}: ${errorText(e, 'nepavyko')}` }, ...scanLog].slice(0, 20);
			}
		}
		scanning = false;
		await tick();
		scanInput?.focus();
	}

	async function copyAll() {
		if (!po) return;
		try {
			await navigator.clipboard.writeText(po.copy_text);
			pushToast('success', 'Visi kodai nukopijuoti');
		} catch {
			pushToast('error', 'Nepavyko nukopijuoti (naršyklė neleidžia).');
		}
	}

	onMount(() => {
		void load();
		fetchWarehouses()
			.then((all) => {
				localWarehouses = all.filter((w) => w.kind === 'local');
				const saved = Number(localStorage.getItem(RECEIVE_WH_KEY));
				receiveWhId = localWarehouses.find((w) => w.id === saved)?.id ?? localWarehouses[0]?.id ?? null;
			})
			.catch(() => {});
	});

	const inputClass =
		'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none';
	const btn =
		'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50';
	const btnPrimary =
		'inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50';
</script>

<svelte:head><title>{po?.number ?? 'Užsakymas tiekėjui'}</title></svelte:head>

<a href="/tiekeju-uzsakymai" class="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
	<ArrowLeft size={15} /> Tiekėjų užsakymai
</a>

{#if loading && !po}
	<Spinner />
{:else if po}
	<PageHeader
		title={isCart ? `Tiekėjo krepšelis ${po.number}` : po.number}
		subtitle={isCart
			? `${po.warehouse_name || po.warehouse_code} · kaupiamas ${cartAgeDays(po.created_at)} d. Prekės iš naujų užsakymų pridedamos čia. Kai užsakysite pas tiekėją – spauskite „Paleisti užsakymą“.`
			: po.warehouse_name || po.warehouse_code}
	>
		{#snippet actions()}
			<Badge label={status.label} tone={status.tone} />
			{#if po?.is_overdue}<Badge label="vėluoja" tone="rose" />{/if}
			<button type="button" class={btn} onclick={() => void copyAll()}>
				<ClipboardCopy size={15} /> Kopijuoti visus
			</button>
			{#if po?.status === 'draft'}
				<button type="button" class={btnPrimary} disabled={busy} onclick={() => void markOrdered()}>
					<Send size={15} /> Paleisti užsakymą
				</button>
			{/if}
			{#if canCancel}
				<button type="button" class={`${btn} text-rose-700`} disabled={busy} onclick={cancelPo}>
					<Ban size={15} /> Atšaukti
				</button>
			{/if}
		{/snippet}
	</PageHeader>

	<div class="mt-4 grid gap-4 lg:grid-cols-3">
		<section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2">
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="text-sm text-slate-600">
					Tiekėjo užsakymo nr.
					<input class={`${inputClass} mt-1 w-full`} bind:value={reference} disabled={!open} />
				</label>
				<label class="text-sm text-slate-600">
					Laukiama data
					<input type="date" class={`${inputClass} mt-1 w-full`} bind:value={expectedDate} disabled={!open} />
				</label>
				<label class="text-sm text-slate-600 sm:col-span-2">
					Pastabos
					<textarea class={`${inputClass} mt-1 w-full`} rows="2" bind:value={notes} disabled={!open}></textarea>
				</label>
			</div>
			{#if open}
				<div class="mt-3 flex justify-end">
					<button type="button" class={btn} disabled={busy} onclick={() => void saveInfo()}>Išsaugoti</button>
				</div>
			{/if}
		</section>
		<section class="space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
			<div class="flex justify-between"><span class="text-slate-500">Sukurta</span>{formatDateTime(po.created_at)}</div>
			<div class="flex justify-between"><span class="text-slate-500">Užsakyta</span>{formatDateTime(po.ordered_at)}</div>
			<div class="flex justify-between"><span class="text-slate-500">Gauta</span>{formatDateTime(po.received_at)}</div>
			<div class="flex justify-between"><span class="text-slate-500">Laukiama</span>
				<span class={po.is_overdue ? 'font-semibold text-rose-600' : ''}>{formatDate(po.expected_date)}</span>
			</div>
			<div class="flex justify-between border-t border-slate-100 pt-1">
				<span class="text-slate-500">Gauta / užsakyta</span>{po.qty_received} / {po.qty_ordered} vnt.
			</div>
			<div class="flex justify-between"><span class="text-slate-500">Suma</span>
				{po.total_cost_eur != null ? formatMoney(po.total_cost_eur) : '—'}
			</div>
		</section>
	</div>

	{#if open || scanLog.length}
		<section class="mt-4 rounded-2xl border border-sky-200 bg-sky-50/50 p-4 shadow-sm">
			{#if open}
			<div class="flex flex-wrap items-center gap-3">
				<ScanBarcode size={20} class="text-sky-700" />
				<input
					bind:this={scanInput}
					class={`${inputClass} min-w-64 flex-1 font-mono`}
					placeholder="Nuskanuokite EAN arba įveskite kodą ir Enter"
					bind:value={scanCode}
					onkeydown={(e) => e.key === 'Enter' && scan()}
				/>
				{#if localWarehouses.length > 1}
					<select
						class={inputClass}
						bind:value={receiveWhId}
						onchange={rememberWarehouse}
						aria-label="Priimti į sandėlį"
					>
						{#each localWarehouses as w (w.id)}
							<option value={w.id}>{w.name || w.code}</option>
						{/each}
					</select>
				{/if}
			</div>
			<p class="mt-2 text-xs text-slate-500">
				Kiekvienas nuskaitymas = 1 vnt. (pakuotės EAN = visa pakuotė). Prekės pirmiausia skiriamos
				laukiantiems užsakymams, likutis – į sandėlį.
			</p>
			{/if}
			{#if scanLog.length}
				<ul class="mt-2 space-y-0.5 text-sm">
					{#each scanLog as entry, i (i)}
						<li class={entry.ok ? 'text-emerald-700' : 'text-rose-700'}>{entry.text}</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	<section class="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-2 font-medium">Tiekėjo kodas</th>
						<th class="px-4 py-2 font-medium">Prekė</th>
						<th class="px-4 py-2 text-right font-medium">Užsakyta</th>
						<th class="px-4 py-2 text-right font-medium">Gauta</th>
						<th class="px-4 py-2 font-medium">Kam</th>
						<th class="px-4 py-2 text-right font-medium">Kaina</th>
						{#if open}<th class="px-4 py-2 text-right font-medium">Atvyko dabar</th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each po.lines as l (l.id)}
						{@const done = l.qty_received >= l.qty_ordered}
						<tr class={`border-t border-slate-100 align-top ${done ? 'bg-emerald-50/40' : 'hover:bg-slate-50'}`}>
							<td class="px-4 py-2">
								<div class="flex items-center gap-2">
									<CopyText text={l.order_code} mono class="text-base font-semibold text-slate-900" />
									{#if l.search_url}
										<a href={l.search_url} target="_blank" rel="noopener noreferrer"
											class="rounded p-1 text-sky-600 hover:bg-sky-50" title="Ieškoti pas tiekėją">
											<ExternalLink size={14} />
										</a>
									{/if}
								</div>
							</td>
							<td class="px-4 py-2">
								<div class="text-slate-800">{l.name || '—'}</div>
								<div class="flex flex-wrap gap-x-3 text-xs text-slate-400">
									<span>SKU <CopyText text={l.sku} mono /></span>
									{#if l.barcode}<span>EAN {l.barcode}</span>{/if}
									{#if l.trade_pack_qty && l.trade_pack_qty > 1}
										<span class="text-slate-500">tiekėjo pakuotė {l.trade_pack_qty} vnt.</span>
									{/if}
								</div>
							</td>
							<td class="px-4 py-2 text-right">
								{#if open}
									<input
										type="number"
										min={l.qty_received}
										class={`${inputClass} w-20 py-1 text-right`}
										bind:value={qtyEdits[l.id]}
										onchange={() => saveQty(l.id, l.qty_ordered)}
										aria-label="Užsakytas kiekis"
									/>
								{:else}
									{l.qty_ordered}
								{/if}
							</td>
							<td class={`px-4 py-2 text-right font-semibold ${done ? 'text-emerald-700' : 'text-slate-700'}`}>
								{l.qty_received}
							</td>
							<td class="px-4 py-2">
								<div class="flex flex-wrap gap-1">
									{#each l.demands as d (d.order_line_id)}
										<a href={`/uzsakymai/${d.order_id}`}
											class="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-sky-700 hover:bg-sky-100">
											#{d.order_id} {d.qty_received}/{d.qty}
										</a>
									{/each}
									{#if l.qty_for_stock > 0}
										<span class="rounded-md bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
											atsargoms {l.qty_for_stock}
										</span>
									{/if}
								</div>
							</td>
							<td class="px-4 py-2 text-right text-slate-600">
								{l.unit_cost_eur != null ? formatMoney(l.unit_cost_eur) : '—'}
							</td>
							{#if open}
								<td class="px-4 py-2 text-right">
									<input
										type="number"
										min="0"
										placeholder={done ? '' : String(l.qty_ordered - l.qty_received)}
										class={`${inputClass} w-20 py-1 text-right`}
										bind:value={receiveQty[l.id]}
										aria-label="Atvykęs kiekis"
									/>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if open}
			<div class="flex flex-wrap items-start justify-between gap-4 border-t border-slate-200 px-4 py-3">
				<div class="w-full max-w-md">
					<p class="mb-1 text-xs text-slate-500">Pridėti prekę</p>
					<VariantSearch onselect={(v) => void addLine(v)} />
				</div>
				<button type="button" class={btnPrimary} disabled={busy || receiveTotal === 0} onclick={() => void receiveManual()}>
					<PackageCheck size={15} /> Priimti {receiveTotal ? `${receiveTotal} vnt.` : ''}
				</button>
			</div>
		{/if}
	</section>
{/if}
