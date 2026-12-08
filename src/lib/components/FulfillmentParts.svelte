<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { AlertTriangle, Check, ExternalLink, ShoppingCart, Truck } from '@lucide/svelte';
	import Badge from './Badge.svelte';
	import CopyText from './CopyText.svelte';
	import Modal from './Modal.svelte';
	import {
		ApiError,
		createPartialShipment,
		fetchOrderDetail,
		fulfillmentPartAction,
		generateLabelForShipment,
		updateFulfillmentPart,
		type OpsFulfillmentPart,
		type OpsFulfillmentPartAction,
		type OpsOrderDetail
	} from '#lib/api/client';
	import { formatDate } from '#lib/format';
	import {
		FULFILLMENT_ROUTE,
		fulfillmentPartStatusLabel,
		fulfillmentRouteLabel,
		fulfillmentStatusLabel
	} from '#lib/labels';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let { order, onupdate }: { order: OpsOrderDetail; onupdate: (o: OpsOrderDetail) => void } =
		$props();

	const parts = $derived(order.fulfillment_parts ?? []);
	const DIRECT = ['supplier_our_label', 'supplier_own_carrier'];

	let busy = $state(false);
	// Redaguojami laukai pagal dalies id (tiekėjo nr., laukiama data).
	let refEdits = $state<Record<number, string>>({});
	let dateEdits = $state<Record<number, string>>({});
	// Paskutinės serverio reikšmės: neišsaugoti kitų dalių juodraščiai neperrašomi.
	let serverRef: Record<number, string> = {};
	let serverDate: Record<number, string> = {};

	$effect(() => {
		const refs: Record<number, string> = {};
		const dates: Record<number, string> = {};
		for (const p of parts) {
			const prevRef = untrack(() => refEdits[p.id]);
			const prevDate = untrack(() => dateEdits[p.id]);
			refs[p.id] =
				prevRef === undefined || prevRef === serverRef[p.id] ? p.supplier_reference : prevRef;
			dates[p.id] =
				prevDate === undefined || prevDate === serverDate[p.id] ? p.expected_date : prevDate;
			serverRef[p.id] = p.supplier_reference;
			serverDate[p.id] = p.expected_date;
		}
		refEdits = refs;
		dateEdits = dates;
	});

	let receivePart = $state<OpsFulfillmentPart | null>(null);
	let receiveQty = $state<Record<number, string>>({});
	let problemPart = $state<OpsFulfillmentPart | null>(null);
	let problemReason = $state('');
	let shipPart = $state<OpsFulfillmentPart | null>(null);
	let shipTracking = $state('');
	let shipCarrier = $state('');
	let partialOpen = $state(false);
	let partialQty = $state<Record<number, string>>({});

	// Mūsų siunčiamos (ne tiekėjo) eilutės: kiek dar neišsiųsta ir kiek jau galima siųsti.
	const ourLines = $derived(
		parts
			.filter((p) => !DIRECT.includes(p.route) && p.status !== 'cancelled')
			.flatMap((p) => p.lines)
	);
	const shippableLines = $derived(ourLines.filter((l) => l.qty_shippable > 0));
	const shippableTotal = $derived(shippableLines.reduce((s, l) => s + l.qty_shippable, 0));
	const unshippedTotal = $derived(
		ourLines.reduce((s, l) => s + Math.max(l.qty - l.qty_shipped, 0), 0)
	);
	// Išimtis: dalį jau turime, likusios dar laukiama.
	const canPartial = $derived(shippableTotal > 0 && unshippedTotal > shippableTotal);

	const PRIMARY: Record<string, string> = {
		add_to_cart: 'Į tiekėjo krepšelį',
		open_cart: 'Atidaryti krepšelį',
		mark_ordered: 'Pažymėti užsakytu',
		receive: 'Priimti prekes',
		mark_shipped: 'Tiekėjas išsiuntė',
		resolve_problem: 'Problema išspręsta'
	};

	type Step = { label: string; done: boolean; at: string };

	function steps(p: OpsFulfillmentPart): Step[] {
		if (p.route === 'own_stock') {
			return [{ label: 'Mūsų sandėlyje', done: p.status === 'in_warehouse', at: p.received_at }];
		}
		const ordered = ['ordered', 'partially_received', 'in_warehouse', 'shipped'].includes(p.status);
		const last = DIRECT.includes(p.route)
			? { label: 'Tiekėjas išsiuntė', done: p.status === 'shipped', at: p.shipped_at }
			: { label: 'Gauta mūsų sandėlyje', done: p.status === 'in_warehouse', at: p.received_at };
		const inCart = ordered || (!!p.cart_po_id && p.qty_uncovered === 0);
		return [
			{ label: 'Reikia užsakyti', done: true, at: '' },
			{ label: 'Tiekėjo krepšelyje', done: inCart, at: '' },
			{ label: 'Užsakyta', done: ordered || !!p.ordered_at, at: p.ordered_at },
			last
		];
	}

	function received(p: OpsFulfillmentPart) {
		return p.lines.reduce((s, l) => s + l.qty_received, 0);
	}

	function total(p: OpsFulfillmentPart) {
		return p.lines.reduce((s, l) => s + l.qty, 0);
	}

	function searchUrl(p: OpsFulfillmentPart, code: string) {
		return p.supplier_search_url && code
			? p.supplier_search_url.replace('{code}', encodeURIComponent(code))
			: '';
	}

	async function run(fn: () => Promise<OpsOrderDetail>, okText: string) {
		if (busy) return false;
		busy = true;
		try {
			onupdate(await fn());
			if (okText) pushToast('success', okText);
			return true;
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Veiksmas nepavyko.');
			return false;
		} finally {
			busy = false;
		}
	}

	const act = (p: OpsFulfillmentPart, action: OpsFulfillmentPartAction, payload = {}, ok = '') =>
		run(() => fulfillmentPartAction(order.id, p.id, action, payload), ok);

	function primary(p: OpsFulfillmentPart) {
		const a = p.next_actions[0];
		if (a === 'add_to_cart') {
			void act(p, 'add-to-cart', {}, 'Įdėta į tiekėjo krepšelį');
		} else if (a === 'open_cart' && p.cart_po_id) {
			void goto(`/tiekeju-uzsakymai/${p.cart_po_id}`);
		} else if (a === 'mark_ordered') {
			// Tik kai krepšelis negalimas (nėra tiekėjo ar varianto).
			void act(
				p,
				'mark-ordered',
				{ supplier_reference: refEdits[p.id] ?? '', expected_date: dateEdits[p.id] || null },
				'Pažymėta užsakyta'
			);
		} else if (a === 'receive') {
			receivePart = p;
			receiveQty = Object.fromEntries(
				p.lines.map((l) => [l.order_line_id, String(Math.max(l.qty - l.qty_received, 0))])
			);
		} else if (a === 'mark_shipped') {
			shipPart = p;
			shipTracking = p.shipment_tracking_number || '';
			shipCarrier = '';
		} else if (a === 'resolve_problem') {
			void act(p, 'resolve-problem', {}, 'Problema išspręsta');
		}
	}

	async function submitReceive() {
		const p = receivePart;
		if (!p) return;
		const entered = p.lines.map((l) => ({
			order_line_id: l.order_line_id,
			qty: Number(receiveQty[l.order_line_id] || 0)
		}));
		if (entered.some((l) => !Number.isInteger(l.qty) || l.qty < 0)) {
			pushToast('error', 'Kiekis turi būti sveikas neneigiamas skaičius.');
			return;
		}
		const lines = entered.filter((l) => l.qty > 0);
		if (!lines.length) {
			pushToast('error', 'Įveskite atvykusį kiekį.');
			return;
		}
		if (await act(p, 'receive', { lines }, 'Prekės priimtos')) receivePart = null;
	}

	async function submitShipped() {
		const p = shipPart;
		if (!p) return;
		const payload = { tracking_number: shipTracking.trim(), carrier_code: shipCarrier.trim() };
		if (await act(p, 'mark-shipped', payload, 'Pažymėta išsiųsta')) shipPart = null;
	}

	async function supplierLabel(p: OpsFulfillmentPart) {
		if (await act(p, 'supplier-label', {}, 'Etiketė tiekėjui sugeneruota')) return;
		// Siunta galėjo būti sukurta ir nepavykus etiketei – parodom ją.
		try {
			onupdate(await fetchOrderDetail(order.id));
		} catch {
			/* klaida jau parodyta */
		}
	}

	function openPartial() {
		partialQty = Object.fromEntries(
			shippableLines.map((l) => [l.order_line_id, String(l.qty_shippable)])
		);
		partialOpen = true;
	}

	async function submitPartial() {
		const entered = shippableLines.map((l) => ({
			order_line_id: l.order_line_id,
			qty: Number(partialQty[l.order_line_id] || 0),
			max: l.qty_shippable
		}));
		if (entered.some((l) => !Number.isInteger(l.qty) || l.qty < 0 || l.qty > l.max)) {
			pushToast('error', 'Kiekis turi būti sveikas skaičius, ne didesnis nei turima.');
			return;
		}
		const lines = entered
			.filter((l) => l.qty > 0)
			.map(({ order_line_id, qty }) => ({ order_line_id, qty }));
		if (!lines.length) {
			pushToast('error', 'Pasirinkite bent vieną prekę.');
			return;
		}
		if (busy) return;
		busy = true;
		try {
			const shipment = await createPartialShipment(order.id, lines);
			try {
				await generateLabelForShipment(shipment.id);
				pushToast('success', `Siunta S${shipment.id} sukurta, etiketė sugeneruota`);
			} catch (e) {
				pushToast(
					'error',
					`Siunta S${shipment.id} sukurta, bet etiketės sugeneruoti nepavyko: ${
						e instanceof ApiError ? e.message : 'klaida'
					}`
				);
			}
			partialOpen = false;
			onupdate(await fetchOrderDetail(order.id));
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Siuntos sukurti nepavyko.');
		} finally {
			busy = false;
		}
	}

	async function submitProblem() {
		const p = problemPart;
		if (!p || !problemReason.trim()) return;
		if (await act(p, 'report-problem', { reason: problemReason.trim() }, 'Problema pažymėta'))
			problemPart = null;
	}

	function saveDetails(p: OpsFulfillmentPart) {
		const date = dateEdits[p.id] ?? '';
		void run(
			() =>
				updateFulfillmentPart(order.id, p.id, {
					supplier_reference: refEdits[p.id] ?? '',
					...(date ? { expected_date: date } : { clear_expected_date: true })
				}),
			'Išsaugota'
		);
	}

	function setRoute(p: OpsFulfillmentPart, route: string) {
		if (route === p.route) return;
		void act(p, 'set-route', { route }, 'Maršrutas pakeistas');
	}

	const inputClass =
		'rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none';
	const fs = $derived(order.fulfillment_status ? fulfillmentStatusLabel(order.fulfillment_status) : null);
</script>

<section class="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
	<div class="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
		<h2 class="text-base font-semibold text-slate-900">
			Vykdymas <span class="text-slate-400">({parts.length})</span>
		</h2>
		{#if fs}<Badge label={fs.label} tone={fs.tone} />{/if}
		<span class="text-xs text-slate-500">Siunčiama kartu, kai turimos visos prekės.</span>
		{#if canPartial}
			<button
				type="button"
				class="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
				disabled={busy}
				onclick={openPartial}
			>
				<Truck size={14} />
				Išsiųsti dalį dabar
			</button>
		{/if}
	</div>
	{#if parts.length === 0}
		<p class="px-5 py-4 text-sm text-slate-500">Vykdymo dalių nėra.</p>
	{:else}
		<ul class="divide-y divide-slate-100">
			{#each parts as p (p.id)}
				{@const st = fulfillmentPartStatusLabel(p.status)}
				{@const main = p.next_actions[0]}
				<li class="px-5 py-4">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-semibold text-slate-900">
									{p.warehouse_name || p.warehouse_code || 'Sandėlis nenustatytas'}
								</span>
								<Badge label={st.label} tone={st.tone} />
								{#if p.is_overdue}<Badge label="vėluoja" tone="rose" />{/if}
								{#if received(p) > 0 && received(p) < total(p)}
									<span class="text-xs text-slate-500">gauta {received(p)} iš {total(p)}</span>
								{/if}
							</div>
							<div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
								{#if p.next_actions.includes('set_route')}
									<select
										class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600"
										value={p.route}
										disabled={busy}
										onchange={(e) => setRoute(p, e.currentTarget.value)}
										aria-label="Kaip siunčiama"
									>
										{#each Object.entries(FULFILLMENT_ROUTE) as [value, label] (value)}
											<option {value}>{label}</option>
										{/each}
									</select>
								{:else}
									<span>{fulfillmentRouteLabel(p.route)}</span>
								{/if}
								{#if p.route_overridden}<span class="text-amber-700">(pakeista šiam užsakymui)</span>{/if}
							</div>
							{#if p.problem_reason}
								<p class="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-sm text-rose-700">
									<AlertTriangle size={14} />
									{p.problem_reason}
								</p>
							{/if}
						</div>
						<div class="flex flex-wrap items-center gap-2">
							{#if main && PRIMARY[main]}
								<button
									type="button"
									class="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
									disabled={busy}
									onclick={() => primary(p)}
								>
									{PRIMARY[main]}
								</button>
							{/if}
							{#if p.route === 'supplier_our_label' && !['shipped', 'cancelled'].includes(p.status)}
								<button
									type="button"
									class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
									disabled={busy}
									onclick={() => supplierLabel(p)}
								>
									{p.shipment_label_url ? 'Nauja etiketė tiekėjui' : 'Etiketė tiekėjui'}
								</button>
							{/if}
							{#if p.next_actions.includes('report_problem')}
								<button
									type="button"
									class="rounded-lg border border-rose-200 px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50"
									disabled={busy}
									onclick={() => {
										problemPart = p;
										problemReason = '';
									}}
								>
									Problema
								</button>
							{/if}
						</div>
					</div>

					<ol class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
						{#each steps(p) as s, i (i)}
							{#if i > 0}<span class="h-px w-6 bg-slate-300"></span>{/if}
							<li
								class={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ring-1 ring-inset ${s.done ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-slate-50 text-slate-500 ring-slate-200'}`}
							>
								{#if s.done}<Check size={12} />{/if}
								{s.label}
								{#if s.at}<span class="text-slate-400">{formatDate(s.at)}</span>{/if}
							</li>
						{/each}
					</ol>

					{#if p.shipment_id}
						<div class="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
							<Truck size={13} />
							<span>Siunta S{p.shipment_id}</span>
							{#if p.shipment_tracking_number}
								<CopyText text={p.shipment_tracking_number} mono />
							{:else}
								<span>sekimo nr. dar nėra</span>
							{/if}
							{#if p.shipment_label_url}
								<a
									href={p.shipment_label_url}
									target="_blank"
									rel="noreferrer noopener"
									class="font-medium text-sky-700 hover:text-sky-900"
								>
									Etiketė PDF
								</a>
							{/if}
						</div>
					{/if}

					{#if p.purchase_orders?.length}
						<div class="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
							<ShoppingCart size={13} />
							{#each p.purchase_orders as po (po.id)}
								<a
									href={`/tiekeju-uzsakymai/${po.id}`}
									class={`rounded-md px-2 py-0.5 font-medium ring-1 ring-inset ${po.status === 'draft' ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-sky-50 text-sky-700 ring-sky-200'}`}
								>
									{po.number}
									{po.status === 'draft' ? '· krepšelyje, nepaleista' : ''}
								</a>
							{/each}
							{#if p.status === 'to_order' && p.qty_uncovered > 0}
								<span class="text-amber-700">dar neįdėta {p.qty_uncovered} vnt.</span>
							{/if}
						</div>
					{/if}

					{#if p.route !== 'own_stock' && !['shipped', 'cancelled'].includes(p.status) && (p.status !== 'to_order' || main === 'mark_ordered')}
						<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
							<input
								class={`${inputClass} w-48`}
								placeholder="Tiekėjo užsakymo nr."
								bind:value={refEdits[p.id]}
								aria-label="Tiekėjo užsakymo nr."
							/>
							<input
								type="date"
								class={inputClass}
								bind:value={dateEdits[p.id]}
								aria-label="Laukiama data"
							/>
							{#if p.status !== 'to_order'}
								<button
									type="button"
									class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
									disabled={busy ||
										((refEdits[p.id] ?? '') === p.supplier_reference &&
											(dateEdits[p.id] ?? '') === p.expected_date)}
									onclick={() => saveDetails(p)}
								>
									Išsaugoti
								</button>
							{/if}
						</div>
					{:else if p.supplier_reference}
						<p class="mt-2 text-xs text-slate-500">Tiekėjo nr.: {p.supplier_reference}</p>
					{/if}

					<table class="mt-3 min-w-full text-left text-xs">
						<thead class="text-[11px] tracking-wide text-slate-400 uppercase">
							<tr>
								<th class="pr-3 pb-1 font-medium">Prekė</th>
								<th class="pr-3 pb-1 font-medium">SKU</th>
								<th class="pr-3 pb-1 font-medium">Tiekėjo kodas</th>
								<th class="pb-1 text-right font-medium">Gauta / reikia</th>
							</tr>
						</thead>
						<tbody>
							{#each p.lines as l (l.order_line_id)}
								{@const url = searchUrl(p, l.supplier_code)}
								<tr class="border-t border-slate-100">
									<td class="py-1 pr-3 text-slate-700">{l.name || '—'}</td>
									<td class="py-1 pr-3"><CopyText text={l.sku || '—'} mono /></td>
									<td class="py-1 pr-3">
										{#if l.supplier_code}
											<span class="inline-flex items-center gap-1">
												<CopyText text={l.supplier_code} mono />
												{#if url}
													<a
														href={url}
														target="_blank"
														rel="noopener noreferrer"
														class="text-sky-700 hover:text-sky-900"
														title="Ieškoti pas tiekėją"
													>
														<ExternalLink size={13} />
													</a>
												{/if}
											</span>
										{:else}—{/if}
									</td>
									<td
										class={`py-1 text-right font-semibold ${l.qty_received >= l.qty ? 'text-emerald-700' : 'text-slate-800'}`}
									>
										{p.route === 'own_stock' ? l.qty : `${l.qty_received} / ${l.qty}`}
										{#if l.qty_shipped > 0 && !DIRECT.includes(p.route)}
											<span class="block text-[11px] font-normal text-slate-500">
												išsiųsta {l.qty_shipped}
											</span>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<Modal
	bind:open={
		() => receivePart !== null,
		(v) => {
			if (!v) receivePart = null;
		}
	}
	title="Priimti prekes"
	subtitle={receivePart ? receivePart.warehouse_name || receivePart.warehouse_code : ''}
>
	{#if receivePart}
		<p class="mb-3 text-sm text-slate-500">
			Įveskite, kiek atvyko dabar. Prekes iš tiekėjų užsakymo (PO) patogiau priimti per „Tiekėjų
			užsakymai“.
		</p>
		<ul class="space-y-2">
			{#each receivePart.lines as l (l.order_line_id)}
				<li class="flex items-center justify-between gap-3 text-sm">
					<span class="min-w-0 truncate">
						<span class="font-mono text-xs text-slate-500">{l.sku}</span>
						{l.name}
						<span class="text-xs text-slate-400">({l.qty_received}/{l.qty})</span>
					</span>
					<input
						type="number"
						min="0"
						max={l.qty - l.qty_received}
						class={`${inputClass} w-20 text-right`}
						bind:value={receiveQty[l.order_line_id]}
						aria-label={`Atvyko ${l.sku}`}
					/>
				</li>
			{/each}
		</ul>
	{/if}
	{#snippet footer()}
		<button
			type="button"
			class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
			onclick={() => (receivePart = null)}
		>
			Atšaukti
		</button>
		<button
			type="button"
			class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
			disabled={busy}
			onclick={submitReceive}
		>
			Priimti
		</button>
	{/snippet}
</Modal>

<Modal
	bind:open={
		() => problemPart !== null,
		(v) => {
			if (!v) problemPart = null;
		}
	}
	title="Pažymėti problemą"
	subtitle={problemPart ? problemPart.warehouse_name || problemPart.warehouse_code : ''}
>
	<label class="block text-sm font-medium text-slate-700" for="problem-reason">Priežastis</label>
	<textarea
		id="problem-reason"
		class={`${inputClass} mt-1 w-full`}
		rows="3"
		placeholder="Pvz.: tiekėjas neturi, vėluoja, pažeista prekė"
		bind:value={problemReason}
	></textarea>
	{#snippet footer()}
		<button
			type="button"
			class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
			onclick={() => (problemPart = null)}
		>
			Atšaukti
		</button>
		<button
			type="button"
			class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
			disabled={busy || !problemReason.trim()}
			onclick={submitProblem}
		>
			Pažymėti
		</button>
	{/snippet}
</Modal>

<Modal
	bind:open={
		() => shipPart !== null,
		(v) => {
			if (!v) shipPart = null;
		}
	}
	title="Tiekėjas išsiuntė"
	subtitle={shipPart ? shipPart.warehouse_name || shipPart.warehouse_code : ''}
>
	<p class="mb-3 text-sm text-slate-500">
		Sekimo nr. iš karto matys klientas. Jei tiekėjas jo nedavė, palikite tuščią.
	</p>
	<div class="grid gap-3 sm:grid-cols-2">
		<label class="block text-sm font-medium text-slate-700">
			Sekimo nr.
			<input class={`${inputClass} mt-1 w-full font-mono`} bind:value={shipTracking} />
		</label>
		<label class="block text-sm font-medium text-slate-700">
			Kurjeris
			<input
				class={`${inputClass} mt-1 w-full`}
				placeholder="pvz. DPD, Omniva, GLS"
				bind:value={shipCarrier}
			/>
		</label>
	</div>
	{#snippet footer()}
		<button
			type="button"
			class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
			onclick={() => (shipPart = null)}
		>
			Atšaukti
		</button>
		<button
			type="button"
			class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
			disabled={busy}
			onclick={submitShipped}
		>
			Pažymėti išsiųsta
		</button>
	{/snippet}
</Modal>

<Modal bind:open={partialOpen} title="Išsiųsti dalį dabar" subtitle="Atskira siunta su savo etikete">
	<p class="mb-3 text-sm text-slate-500">
		Pasirinkite, kiek jau turimų prekių siųsti dabar. Likusios lauks ir bus išsiųstos atskirai.
	</p>
	<ul class="max-h-[55vh] space-y-2 overflow-y-auto">
		{#each shippableLines as l (l.order_line_id)}
			<li class="flex items-center justify-between gap-3 text-sm">
				<span class="min-w-0 truncate">
					<span class="font-mono text-xs text-slate-500">{l.sku}</span>
					{l.name}
					<span class="text-xs text-slate-400">(turima {l.qty_shippable})</span>
				</span>
				<input
					type="number"
					min="0"
					max={l.qty_shippable}
					class={`${inputClass} w-20 text-right`}
					bind:value={partialQty[l.order_line_id]}
					aria-label={`Siųsti ${l.sku}`}
				/>
			</li>
		{/each}
	</ul>
	{#snippet footer()}
		<button
			type="button"
			class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
			onclick={() => (partialOpen = false)}
		>
			Atšaukti
		</button>
		<button
			type="button"
			class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
			disabled={busy}
			onclick={submitPartial}
		>
			Sukurti siuntą ir etiketę
		</button>
	{/snippet}
</Modal>
