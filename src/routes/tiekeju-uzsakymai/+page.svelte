<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { ClipboardCopy, ExternalLink, Plus, RefreshCw, ShoppingCart, Trash2 } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import CopyText from '#lib/components/CopyText.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import VariantSearch from '#lib/components/VariantSearch.svelte';
	import {
		ApiError,
		createPurchaseOrder,
		fetchPurchaseOrders,
		fetchToOrder,
		fetchWarehouses,
		type OpsPurchaseOrder,
		type OpsToOrderGroup,
		type OpsVariantPicker,
		type OpsWarehouse
	} from '#lib/api/client';
	import { formatDate, formatMoney } from '#lib/format';
	import { purchaseOrderStatusLabel } from '#lib/labels';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Tab = 'to_order' | 'waiting' | 'overdue' | 'draft' | 'all';
	const TABS: { id: Tab; label: string }[] = [
		{ id: 'to_order', label: 'Reikia užsakyti' },
		{ id: 'waiting', label: 'Užsakyta, laukiama' },
		{ id: 'overdue', label: 'Vėluoja' },
		{ id: 'draft', label: 'Juodraščiai' },
		{ id: 'all', label: 'Visi' }
	];
	const PAGE_SIZE = 25;

	let tab = $state<Tab>('to_order');
	let loading = $state(true);
	let groups = $state<OpsToOrderGroup[]>([]);
	// PO kiekiai ranka: `${warehouse_id}:${variant_id}` → kiekis (numatytas = reikalingas).
	let qtyEdits = $state<Record<string, string>>({});
	let orders = $state<OpsPurchaseOrder[]>([]);
	let total = $state(0);
	let page = $state(1);
	let q = $state('');
	let creating = $state<number | null>(null);

	// Naujas PO atsargoms
	let warehouses = $state<OpsWarehouse[]>([]);
	let stockOpen = $state(false);
	let stockWarehouseId = $state<number | null>(null);
	let stockLines = $state<{ variant: OpsVariantPicker; qty: string }[]>([]);
	let stockBusy = $state(false);

	const supplierWarehouses = $derived(warehouses.filter((w) => w.kind === 'remote'));

	const key = (whId: number | null, variantId: number | null) => `${whId}:${variantId}`;

	async function load(pageNum = page) {
		loading = true;
		try {
			if (tab === 'to_order') {
				const res = await fetchToOrder();
				groups = res.groups;
				const next: Record<string, string> = {};
				for (const g of groups)
					for (const it of g.items) next[key(g.warehouse_id, it.variant_id)] = String(it.qty_needed);
				qtyEdits = next;
				return;
			}
			const params: Record<string, string | number | boolean> = { page: pageNum, page_size: PAGE_SIZE };
			if (tab === 'waiting') params.status = 'ordered,partially_received';
			if (tab === 'overdue') params.overdue = true;
			if (tab === 'draft') params.status = 'draft';
			if (q.trim()) params.q = q.trim();
			const res = await fetchPurchaseOrders(params);
			orders = res.results;
			total = res.total_count;
			page = res.page;
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko įkelti.');
		} finally {
			loading = false;
		}
	}

	function switchTab(next: Tab) {
		if (tab === next) return;
		tab = next;
		void load(1);
	}

	function groupCopyText(g: OpsToOrderGroup): string {
		return g.items
			.map((it) => [it.order_code, Number.parseInt(qtyEdits[key(g.warehouse_id, it.variant_id)] ?? '0', 10)] as const)
			.filter(([code, qty]) => code && qty > 0)
			.map(([code, qty]) => `${code}\t${qty}`)
			.join('\n');
	}

	async function copy(text: string, what: string) {
		try {
			await navigator.clipboard.writeText(text);
			pushToast('success', `${what} nukopijuota`);
		} catch {
			pushToast('error', 'Nepavyko nukopijuoti (naršyklė neleidžia).');
		}
	}

	async function createFromGroup(g: OpsToOrderGroup) {
		if (g.warehouse_id == null) return;
		const lines = g.items
			.filter((it) => it.variant_id != null)
			.map((it) => ({
				variant_id: it.variant_id as number,
				qty: Number.parseInt(qtyEdits[key(g.warehouse_id, it.variant_id)] ?? '0', 10) || 0
			}))
			.filter((l) => l.qty > 0);
		if (!lines.length) {
			pushToast('error', 'Visi kiekiai lygūs 0.');
			return;
		}
		creating = g.warehouse_id;
		try {
			const po = await createPurchaseOrder({ warehouse_id: g.warehouse_id, lines });
			pushToast('success', `Sukurtas ${po.number}`);
			await goto(`/tiekeju-uzsakymai/${po.id}`);
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko sukurti užsakymo.');
		} finally {
			creating = null;
		}
	}

	function openStock() {
		stockOpen = true;
		stockLines = [];
		stockWarehouseId = supplierWarehouses[0]?.id ?? null;
	}

	function addStockLine(v: OpsVariantPicker) {
		if (stockLines.some((l) => l.variant.variant_id === v.variant_id)) return;
		stockLines = [...stockLines, { variant: v, qty: '1' }];
	}

	async function createStockPo() {
		if (stockWarehouseId == null || stockBusy) return;
		const lines = stockLines
			.map((l) => ({ variant_id: l.variant.variant_id, qty: Number.parseInt(l.qty, 10) || 0 }))
			.filter((l) => l.qty > 0);
		if (!lines.length) {
			pushToast('error', 'Pridėkite bent vieną prekę.');
			return;
		}
		stockBusy = true;
		try {
			const po = await createPurchaseOrder({ warehouse_id: stockWarehouseId, lines, link_demand: false });
			stockOpen = false;
			await goto(`/tiekeju-uzsakymai/${po.id}`);
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko sukurti užsakymo.');
		} finally {
			stockBusy = false;
		}
	}

	onMount(() => {
		void load(1);
		fetchWarehouses()
			.then((w) => (warehouses = w))
			.catch(() => {});
	});

	const inputClass =
		'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none';
	const btn =
		'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50';
	const btnPrimary =
		'inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50';
</script>

<svelte:head><title>Tiekėjų užsakymai</title></svelte:head>

<PageHeader title="Tiekėjų užsakymai" subtitle="Ką užsakyti pas tiekėjus, kas užsakyta ir ko laukiame">
	{#snippet actions()}
		<button type="button" class={btn} onclick={openStock}><Plus size={15} /> Užsakymas atsargoms</button>
		<button type="button" class={btn} onclick={() => void load()}><RefreshCw size={15} /> Atnaujinti</button>
	{/snippet}
</PageHeader>

<div class="mt-4 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
	{#each TABS as t (t.id)}
		<button
			type="button"
			class={`rounded-lg px-4 py-2 text-sm font-medium ${tab === t.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
			onclick={() => switchTab(t.id)}
		>
			{t.label}
		</button>
	{/each}
</div>

{#if loading}
	<Spinner />
{:else if tab === 'to_order'}
	{#if groups.length === 0}
		<section class="mt-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
			<EmptyState title="Nieko užsakyti nereikia" hint="Visos apmokėtų užsakymų prekės jau užsakytos." />
		</section>
	{/if}
	{#each groups as g (g.warehouse_id ?? 'none')}
		<section class="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
			<header class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
				<div>
					<h2 class="text-base font-semibold text-slate-900">
						{g.warehouse_name || g.warehouse_code || 'Sandėlis nepriskirtas'}
					</h2>
					<p class="text-xs text-slate-500">{g.items_count} prekės · {g.qty_total} vnt.</p>
				</div>
				<div class="flex flex-wrap gap-2">
					<button type="button" class={btn} onclick={() => void copy(groupCopyText(g), 'Visi kodai')}>
						<ClipboardCopy size={15} /> Kopijuoti visus
					</button>
					{#if g.warehouse_id != null}
						<button
							type="button"
							class={btnPrimary}
							disabled={creating === g.warehouse_id}
							onclick={() => void createFromGroup(g)}
						>
							<ShoppingCart size={15} /> Sukurti užsakymą tiekėjui
						</button>
					{/if}
				</div>
			</header>
			{#if g.warehouse_id != null && !g.supplier_search_url}
				<p class="border-b border-slate-100 bg-amber-50 px-4 py-2 text-xs text-amber-800">
					Tiekėjo paieškos nuoroda nenustatyta (sandėlio nustatymas „supplier_search_url“, pvz.
					<span class="font-mono">https://b2b.tiekejas.lt/search?q=&#123;code&#125;</span>).
				</p>
			{/if}
			<div class="overflow-x-auto">
				<table class="min-w-full text-left text-sm">
					<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
						<tr>
							<th class="px-4 py-2 font-medium">Tiekėjo kodas</th>
							<th class="px-4 py-2 font-medium">Prekė</th>
							<th class="px-4 py-2 text-right font-medium">Reikia</th>
							<th class="px-4 py-2 text-right font-medium">Užsakyti</th>
							<th class="px-4 py-2 text-right font-medium">Savikaina</th>
							<th class="px-4 py-2 font-medium">Užsakymai</th>
						</tr>
					</thead>
					<tbody>
						{#each g.items as it (it.variant_id ?? it.sku)}
							<tr class="border-t border-slate-100 align-top hover:bg-slate-50">
								<td class="px-4 py-2">
									<div class="flex items-center gap-2">
										<CopyText text={it.order_code} mono class="text-base font-semibold text-slate-900" />
										{#if it.search_url}
											<a
												href={it.search_url}
												target="_blank"
												rel="noopener noreferrer"
												class="rounded p-1 text-sky-600 hover:bg-sky-50"
												title="Ieškoti pas tiekėją"
											>
												<ExternalLink size={14} />
											</a>
										{/if}
									</div>
									{#if !it.supplier_code}
										<span class="text-xs text-amber-700">tiekėjo kodo nėra – rodomas SKU</span>
									{/if}
								</td>
								<td class="px-4 py-2">
									<div class="text-slate-800">{it.name || '—'}</div>
									<div class="flex flex-wrap gap-x-3 text-xs text-slate-400">
										<span>SKU <CopyText text={it.sku} mono /></span>
										{#if it.barcode}<span>EAN {it.barcode}</span>{/if}
										{#if it.trade_pack_qty && it.trade_pack_qty > 1}
											<span class="text-slate-500">tiekėjo pakuotė {it.trade_pack_qty} vnt.</span>
										{/if}
									</div>
								</td>
								<td class="px-4 py-2 text-right font-semibold text-slate-900">{it.qty_needed}</td>
								<td class="px-4 py-2 text-right">
									<input
										type="number"
										min="0"
										class={`${inputClass} w-20 py-1 text-right`}
										bind:value={qtyEdits[key(g.warehouse_id, it.variant_id)]}
										aria-label="Kiekis užsakymui"
									/>
								</td>
								<td class="px-4 py-2 text-right text-slate-600">
									{it.unit_cost_eur != null ? formatMoney(it.unit_cost_eur) : '—'}
								</td>
								<td class="px-4 py-2">
									<div class="flex flex-wrap gap-1">
										{#each it.orders as o (o.order_line_id)}
											<a
												href={`/uzsakymai/${o.order_id}`}
												class="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-sky-700 hover:bg-sky-100"
												title={o.paid_at ? `Apmokėta ${formatDate(o.paid_at)}` : ''}
											>
												#{o.order_id} × {o.qty}
											</a>
										{/each}
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/each}
{:else}
	<section class="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
		<input
			class={inputClass}
			placeholder="PO nr., tiekėjo nr., SKU, kodas"
			bind:value={q}
			onkeydown={(e) => e.key === 'Enter' && void load(1)}
		/>
	</section>
	<section class="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
		{#if orders.length === 0}
			<EmptyState title="Užsakymų nėra" />
		{:else}
			<div class="overflow-x-auto">
				<table class="min-w-full text-left text-sm">
					<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
						<tr>
							<th class="px-4 py-3 font-medium">Nr.</th>
							<th class="px-4 py-3 font-medium">Tiekėjas</th>
							<th class="px-4 py-3 font-medium">Būsena</th>
							<th class="px-4 py-3 font-medium">Tiekėjo nr.</th>
							<th class="px-4 py-3 font-medium">Laukiama</th>
							<th class="px-4 py-3 text-right font-medium">Gauta / užsakyta</th>
							<th class="px-4 py-3 font-medium">Klientų užsakymai</th>
						</tr>
					</thead>
					<tbody>
						{#each orders as po (po.id)}
							{@const st = purchaseOrderStatusLabel(po.status)}
							<tr
								class="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
								onclick={() => goto(`/tiekeju-uzsakymai/${po.id}`)}
							>
								<td class="px-4 py-3 font-medium text-sky-700">
									<a href={`/tiekeju-uzsakymai/${po.id}`}>{po.number}</a>
								</td>
								<td class="px-4 py-3 text-slate-700">{po.warehouse_name || po.warehouse_code}</td>
								<td class="px-4 py-3"><Badge label={st.label} tone={st.tone} /></td>
								<td class="px-4 py-3 font-mono text-xs text-slate-600">{po.supplier_reference || '—'}</td>
								<td class="px-4 py-3">
									<span class={po.is_overdue ? 'font-semibold text-rose-600' : 'text-slate-600'}>
										{formatDate(po.expected_date)}
									</span>
									{#if po.is_overdue}<Badge label="vėluoja" tone="rose" />{/if}
								</td>
								<td class="px-4 py-3 text-right text-slate-700">{po.qty_received} / {po.qty_ordered}</td>
								<td class="px-4 py-3 text-xs text-slate-500">
									{po.order_ids.length ? po.order_ids.map((id) => `#${id}`).join(', ') : 'atsargoms'}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<div class="border-t border-slate-200 px-4 py-3">
				<Pagination {page} pageSize={PAGE_SIZE} {total} onchange={(p) => void load(p)} />
			</div>
		{/if}
	</section>
{/if}

<Modal bind:open={stockOpen} title="Užsakymas atsargoms" subtitle="Be klientų užsakymų – viskas pajamuojama į sandėlį">
	<div class="space-y-4">
		<label class="block text-sm text-slate-600">
			Tiekėjas
			<select class={`${inputClass} mt-1 w-full`} bind:value={stockWarehouseId}>
				{#each supplierWarehouses as w (w.id)}
					<option value={w.id}>{w.name || w.code}</option>
				{/each}
			</select>
		</label>
		<VariantSearch onselect={addStockLine} />
		{#if stockLines.length}
			<ul class="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
				{#each stockLines as l, i (l.variant.variant_id)}
					<li class="flex items-center justify-between gap-3 px-3 py-2 text-sm">
						<span class="min-w-0 truncate">
							<span class="font-mono text-xs text-slate-500">{l.variant.sku}</span>
							{l.variant.product_name || l.variant.name}
						</span>
						<span class="flex items-center gap-2">
							<input type="number" min="1" class={`${inputClass} w-20 py-1 text-right`} bind:value={l.qty} />
							<button
								type="button"
								class="rounded p-1 text-slate-400 hover:text-rose-600"
								aria-label="Pašalinti"
								onclick={() => (stockLines = stockLines.filter((_, j) => j !== i))}
							>
								<Trash2 size={15} />
							</button>
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	{#snippet footer()}
		<button type="button" class={btn} onclick={() => (stockOpen = false)}>Atšaukti</button>
		<button type="button" class={btnPrimary} disabled={stockBusy || !stockLines.length} onclick={() => void createStockPo()}>
			Sukurti juodraštį
		</button>
	{/snippet}
</Modal>
