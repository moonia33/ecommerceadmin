<script lang="ts">
	import { onMount } from 'svelte';
	import { ChevronLeft, ChevronRight, ExternalLink, Plus } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		createRentalBooking,
		fetchRentalBooking,
		fetchRentalBookings,
		fetchRentalCalendar,
		fetchRentalItems,
		quoteRental,
		rentalCancel,
		rentalExtend,
		rentalNote,
		rentalPickup,
		rentalReturn,
		type OpsShop,
		type RentalBooking,
		type RentalCalendar,
		type RentalItemRow,
		type RentalQuote
	} from '#lib/api/client';
	import {
		addDays,
		BOOKING_BAR,
		BOOKING_STATUS,
		DEPOSIT_STATUS,
		dayOffset,
		errorText,
		fmt,
		fmtStamp,
		loadRentalShops,
		mondayOf,
		money,
		nowLocal,
		rememberShop,
		today,
		toInput,
		weekday,
		WEEKDAYS
	} from '#lib/rentals';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const SPAN = 14;

	let shops = $state<OpsShop[]>([]);
	let shopId = $state<number | null>(null);
	let from = $state(mondayOf(today()));
	let cal = $state<RentalCalendar | null>(null);
	let active = $state<RentalBooking[]>([]);
	let items = $state<RentalItemRow[]>([]);
	let loading = $state(true);

	const days = $derived(Array.from({ length: SPAN }, (_, i) => addDays(from, i)));
	const closed = $derived(new Set(cal?.closed_dates ?? []));
	const now = today();
	const pickups = $derived(active.filter((b) => b.status === 'confirmed').sort((a, b) => a.pickup_at.localeCompare(b.pickup_at)));
	const out = $derived(active.filter((b) => b.status === 'picked_up').sort((a, b) => a.return_at.localeCompare(b.return_at)));

	async function load() {
		if (shopId === null) return;
		loading = true;
		try {
			[cal, active, items] = await Promise.all([
				fetchRentalCalendar(shopId, from, addDays(from, SPAN - 1)),
				fetchRentalBookings(shopId, { status: 'confirmed,picked_up' }),
				fetchRentalItems(shopId)
			]);
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko įkelti'));
		} finally {
			loading = false;
		}
	}

	onMount(async () => {
		try {
			({ shops, selected: shopId } = await loadRentalShops());
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko įkelti parduotuvių'));
		}
		await load();
	});

	function shift(n: number) {
		from = n === 0 ? mondayOf(today()) : addDays(from, n);
		load();
	}

	function bars(unitId: number) {
		return (cal?.bookings ?? [])
			.filter((b) => b.unit.id === unitId)
			.map((b) => {
				const start = Math.max(0, dayOffset(b.pickup_at, from));
				const end = Math.min(SPAN, dayOffset(b.return_at, from));
				return { b, left: (start / SPAN) * 100, width: Math.max(((end - start) / SPAN) * 100, 0.8) };
			})
			.filter((x) => x.width > 0);
	}

	// ---------- rezervacijos detalė
	let detail = $state<RentalBooking | null>(null);
	let detailOpen = $state(false);
	let busy = $state(false);
	let pickupForm = $state({ deposit_received: false, balance_collected: false, notes: '' });
	let returnForm = $state({ balance_collected: false, damage_notes: '', deposit_retained_gross: '0' });
	let extendTo = $state('');
	let noteText = $state('');
	let cancelReason = $state('');

	async function open(b: RentalBooking) {
		detail = b;
		detailOpen = true;
		pickupForm = { deposit_received: false, balance_collected: false, notes: '' };
		returnForm = { balance_collected: false, damage_notes: '', deposit_retained_gross: '0' };
		extendTo = toInput(b.return_at);
		noteText = '';
		cancelReason = '';
		try {
			detail = await fetchRentalBooking(b.id);
		} catch (error) {
			pushToast('error', errorText(error));
		}
	}

	async function act(fn: () => Promise<RentalBooking>, ok: string) {
		busy = true;
		try {
			detail = await fn();
			pushToast('success', ok);
			load();
		} catch (error) {
			pushToast('error', errorText(error));
		} finally {
			busy = false;
		}
	}

	// ---------- nauja rezervacija
	let newOpen = $state(false);
	let nb = $state({ item_id: 0, unit_id: null as number | null, pickup_at: '', return_at: '', email: '', full_name: '', phone: '', notes: '', staff_notes: '' });
	let quote = $state<RentalQuote | null>(null);
	let quoteError = $state('');
	const nbItem = $derived(items.find((i) => i.id === nb.item_id));

	function openNew() {
		nb = { item_id: items[0]?.id ?? 0, unit_id: null, pickup_at: '', return_at: '', email: '', full_name: '', phone: '', notes: '', staff_notes: '' };
		quote = null;
		quoteError = '';
		newOpen = true;
	}

	async function refreshQuote() {
		quote = null;
		quoteError = '';
		if (!nb.item_id || !nb.pickup_at || !nb.return_at) return;
		try {
			quote = await quoteRental({ item_id: nb.item_id, pickup_at: nb.pickup_at, return_at: nb.return_at, unit_id: nb.unit_id });
			if (!quote.available) quoteError = 'Šiam laikui laisvo vieneto nėra';
		} catch (error) {
			quoteError = errorText(error);
		}
	}

	async function createNew() {
		busy = true;
		try {
			const b = await createRentalBooking(nb);
			newOpen = false;
			pushToast('success', `Rezervacija #${b.id} sukurta, klientui išsiųstas patvirtinimas`);
			await load();
			open(b);
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko sukurti'));
		} finally {
			busy = false;
		}
	}

	const field = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';
	const lbl = 'text-xs font-medium text-slate-600';
</script>

<div class="space-y-4">
	<PageHeader title="Nuoma" subtitle="Rezervacijų kalendorius, šiandienos atsiėmimai ir grąžinimai.">
		{#snippet actions()}
			{#if shops.length > 1}
				<select bind:value={shopId} onchange={() => ((newOpen = false), rememberShop(shopId), load())} class="rounded-lg border border-slate-300 px-3 py-2 text-sm">
					{#each shops as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			{/if}
			<button type="button" onclick={openNew} disabled={loading || !items.length} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"><Plus size={16} /> Nauja rezervacija</button>
		{/snippet}
	</PageHeader>

	<div class="grid gap-4 lg:grid-cols-2">
		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
			<h2 class="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900">Laukia atsiėmimo</h2>
			{#each pickups as b (b.id)}
				<button type="button" onclick={() => open(b)} class="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2 text-left first:border-t-0 hover:bg-slate-50">
					<span class="w-32 font-mono text-xs {b.pickup_at.slice(0, 10) === now ? 'font-semibold text-sky-700' : b.pickup_at.slice(0, 10) < now ? 'text-rose-600' : 'text-slate-600'}">{fmt(b.pickup_at)}</span>
					<span class="flex-1">{b.item.name} <span class="text-slate-400">{b.unit.label}</span><span class="block text-xs text-slate-500">{b.customer_name} · {b.customer_phone}</span></span>
					{#if Number(b.balance_due_gross) > 0}<span class="text-xs text-amber-700">likutis {money(b.balance_due_gross)}</span>{/if}
				</button>
			{:else}
				<p class="px-4 py-4 text-slate-500">Nėra.</p>
			{/each}
		</section>
		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
			<h2 class="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900">Išnuomota (laukia grąžinimo)</h2>
			{#each out as b (b.id)}
				{@const late = b.return_at.slice(0, 16) < nowLocal()}
				<button type="button" onclick={() => open(b)} class="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2 text-left first:border-t-0 hover:bg-slate-50">
					<span class="w-32 font-mono text-xs {b.return_at.slice(0, 10) < now ? 'font-semibold text-rose-600' : b.return_at.slice(0, 10) === now ? 'font-semibold text-sky-700' : 'text-slate-600'}">{fmt(b.return_at)}</span>
					<span class="flex-1">{b.item.name} <span class="text-slate-400">{b.unit.label}</span><span class="block text-xs text-slate-500">{b.customer_name} · {b.customer_phone}</span></span>
					{#if late}<Badge label="Vėluoja" tone="rose" />{/if}
				</button>
			{:else}
				<p class="px-4 py-4 text-slate-500">Nėra.</p>
			{/each}
		</section>
	</div>

	<section class="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
		<header class="flex items-center justify-between border-b border-slate-100 px-4 py-3">
			<h2 class="font-semibold text-slate-900">Kalendorius · {from} – {addDays(from, SPAN - 1)}</h2>
			<div class="flex items-center gap-1">
				<button type="button" onclick={() => shift(-7)} class="rounded-lg border border-slate-300 p-1.5 hover:bg-slate-50" aria-label="Ankstesnė savaitė"><ChevronLeft size={16} /></button>
				<button type="button" onclick={() => shift(0)} class="rounded-lg border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-50">Šiandien</button>
				<button type="button" onclick={() => shift(7)} class="rounded-lg border border-slate-300 p-1.5 hover:bg-slate-50" aria-label="Kita savaitė"><ChevronRight size={16} /></button>
			</div>
		</header>
		{#if loading && !cal}
			<div class="p-10"><Spinner label="Kraunama…" /></div>
		{:else if cal}
			<div class="overflow-x-auto">
				<div class="min-w-[900px]">
					<div class="flex border-b border-slate-100 text-xs">
						<div class="w-48 shrink-0 px-3 py-2 text-slate-500">Vienetas</div>
						<div class="grid flex-1" style="grid-template-columns: repeat({SPAN}, minmax(0, 1fr))">
							{#each days as d (d)}
								<div class="border-l border-slate-100 px-1 py-2 text-center {closed.has(d) ? 'bg-slate-50 text-slate-400' : ''} {d === now ? 'font-semibold text-sky-700' : ''}">
									{WEEKDAYS[weekday(d)]}<br />{d.slice(8, 10)}.{d.slice(5, 7)}
								</div>
							{/each}
						</div>
					</div>
					{#each cal.units as u (u.id)}
						<div class="flex border-b border-slate-100 last:border-b-0">
							<div class="w-48 shrink-0 px-3 py-2">
								<div class="truncate font-medium">{u.item_name}</div>
								<div class="text-xs text-slate-500">{u.label}{#if u.status !== 'active'} · <span class="text-amber-600">{u.status_label}</span>{/if}</div>
							</div>
							<div class="relative flex-1">
								<div class="absolute inset-0 grid" style="grid-template-columns: repeat({SPAN}, minmax(0, 1fr))">
									{#each days as d (d)}<div class="border-l border-slate-100 {closed.has(d) ? 'bg-slate-50' : ''} {d === now ? 'bg-sky-50/60' : ''}"></div>{/each}
								</div>
								{#each bars(u.id) as { b, left, width } (b.id)}
									<button type="button" onclick={() => open(b)} title={`#${b.id} ${b.customer_name}: ${fmt(b.pickup_at)} – ${fmt(b.return_at)}`} class="absolute top-2 bottom-2 truncate rounded-md px-1.5 text-left text-xs ring-1 {BOOKING_BAR[b.status]}" style="left: {left}%; width: {width}%">
										#{b.id} {b.customer_name}
									</button>
								{/each}
								<div class="h-12"></div>
							</div>
						</div>
					{:else}
						<p class="px-4 py-6 text-slate-500">Vienetų nėra – pridėkite juos <a href="/nuoma/daiktai" class="text-sky-700 hover:underline">nuomos daiktuose</a>.</p>
					{/each}
				</div>
			</div>
		{/if}
	</section>
</div>

<Modal bind:open={detailOpen} title={detail ? `Rezervacija #${detail.id}` : ''} subtitle={detail ? `${detail.item.name} · ${detail.unit.label}` : ''}>
	{#if detail}
		{@const d = detail}
		<div class="max-h-[70vh] space-y-4 overflow-y-auto text-sm">
			<div class="flex flex-wrap items-center gap-2">
				<Badge label={BOOKING_STATUS[d.status].label} tone={BOOKING_STATUS[d.status].tone} />
				<Badge label={`Užstatas: ${DEPOSIT_STATUS[d.deposit_status]?.label ?? d.deposit_status}`} tone={DEPOSIT_STATUS[d.deposit_status]?.tone ?? 'slate'} />
				{#if d.order_id}<a href={`/uzsakymai/${d.order_id}`} class="ml-auto inline-flex items-center gap-1 text-xs text-sky-700 hover:underline">Užsakymas #{d.order_id} <ExternalLink size={12} /></a>{/if}
			</div>
			<dl class="grid grid-cols-2 gap-x-4 gap-y-1">
				<dt class="text-slate-500">Atsiėmimas</dt><dd class="font-mono">{fmt(d.pickup_at)}</dd>
				<dt class="text-slate-500">Grąžinimas</dt><dd class="font-mono">{fmt(d.return_at)}</dd>
				<dt class="text-slate-500">Trukmė</dt><dd>{d.days} par.</dd>
				<dt class="text-slate-500">Kaina</dt><dd>{money(d.price_gross)}</dd>
				<dt class="text-slate-500">Sumokėta</dt><dd>{money(d.paid_gross)}</dd>
				<dt class="text-slate-500">Likutis</dt><dd class={Number(d.balance_due_gross) > 0 ? 'font-semibold text-amber-700' : ''}>{money(d.balance_due_gross)}</dd>
				<dt class="text-slate-500">Užstatas</dt><dd>{money(d.deposit_gross)}{#if Number(d.deposit_retained_gross) > 0} (išskaičiuota {money(d.deposit_retained_gross)}){/if}</dd>
				<dt class="text-slate-500">Klientas</dt><dd>{d.customer_name}<br /><a class="text-sky-700" href={`tel:${d.customer_phone}`}>{d.customer_phone}</a> · {d.customer_email}</dd>
			</dl>
			{#if d.customer_notes}<p class="rounded-lg bg-slate-50 p-2 text-slate-700">Kliento pastaba: {d.customer_notes}</p>{/if}
			{#if d.damage_notes}<p class="rounded-lg bg-rose-50 p-2 text-rose-800">Žala: {d.damage_notes}</p>{/if}

			{#if d.status === 'confirmed'}
				<fieldset class="space-y-2 rounded-lg border border-slate-200 p-3">
					<legend class="px-1 text-xs font-semibold text-slate-700">Atsiėmimas</legend>
					<label class="flex items-center gap-2"><input type="checkbox" bind:checked={pickupForm.deposit_received} /> Gautas užstatas {money(d.deposit_gross)}</label>
					{#if Number(d.balance_due_gross) > 0}<label class="flex items-center gap-2"><input type="checkbox" bind:checked={pickupForm.balance_collected} /> Sumokėtas likutis {money(d.balance_due_gross)}</label>{/if}
					<input bind:value={pickupForm.notes} placeholder="Būklė, priedai (nebūtina)" class="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
					<button type="button" disabled={busy || (Number(d.deposit_gross) > 0 && !pickupForm.deposit_received)} onclick={() => act(() => rentalPickup(d.id, pickupForm), 'Pažymėta: atsiimta')} class="rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500 disabled:opacity-50">Pažymėti atsiimtą</button>
				</fieldset>
			{/if}
			{#if d.status === 'picked_up'}
				<fieldset class="space-y-2 rounded-lg border border-slate-200 p-3">
					<legend class="px-1 text-xs font-semibold text-slate-700">Grąžinimas</legend>
					{#if Number(d.balance_due_gross) > 0}<label class="flex items-center gap-2"><input type="checkbox" bind:checked={returnForm.balance_collected} /> Sumokėtas likutis {money(d.balance_due_gross)}</label>{/if}
					<label class="block"><span class={lbl}>Išskaičiuota iš užstato, €</span><input bind:value={returnForm.deposit_retained_gross} inputmode="decimal" class="mt-1 w-32 rounded-lg border border-slate-300 px-3 py-1.5" /></label>
					<textarea bind:value={returnForm.damage_notes} rows="2" placeholder="Žala / būklė (privaloma, jei išskaičiuojama)" class="w-full rounded-lg border border-slate-300 px-3 py-1.5"></textarea>
					<button type="button" disabled={busy} onclick={() => act(() => rentalReturn(d.id, returnForm), 'Pažymėta: grąžinta')} class="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">Pažymėti grąžintą</button>
				</fieldset>
			{/if}
			{#if d.status === 'confirmed' || d.status === 'picked_up'}
				<fieldset class="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 p-3">
					<legend class="px-1 text-xs font-semibold text-slate-700">Pratęsti</legend>
					<input type="datetime-local" step="1800" bind:value={extendTo} class="rounded-lg border border-slate-300 px-3 py-1.5" />
					<button type="button" disabled={busy || !extendTo || extendTo <= toInput(d.return_at)} onclick={() => act(() => rentalExtend(d.id, extendTo), 'Nuoma pratęsta')} class="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50">Pratęsti</button>
					<span class="w-full text-xs text-slate-500">Kaina perskaičiuojama, likutis mokamas parduotuvėje. Jei vienetas rezervuotas kitam, bus parodyta klaida.</span>
				</fieldset>
			{/if}

			<div class="flex gap-2">
				<input bind:value={noteText} placeholder="Vidinė pastaba" class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5" />
				<button type="button" disabled={busy || !noteText.trim()} onclick={() => act(() => rentalNote(d.id, noteText), 'Pastaba įrašyta').then(() => (noteText = ''))} class="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50">Įrašyti</button>
			</div>

			{#if d.events?.length}
				<ol class="space-y-1 border-l border-slate-200 pl-3 text-xs">
					{#each d.events as e, i (i)}
						<li><span class="font-mono text-slate-400">{fmtStamp(e.created_at)}</span> <span class="font-semibold">{e.kind}</span> {e.message}{#if e.user_email} <span class="text-slate-400">· {e.user_email}</span>{/if}</li>
					{/each}
				</ol>
			{/if}

			{#if d.status === 'pending' || d.status === 'confirmed'}
				<details class="rounded-lg border border-rose-200 p-3">
					<summary class="cursor-pointer text-xs font-semibold text-rose-700">Atšaukti rezervaciją (administracinis)</summary>
					<p class="mt-2 text-xs text-slate-500">Pirkėjui atšaukimas negalimas. Jei užsakymas apmokėtas, pinigų grąžinimą tvarkykite užsakyme.</p>
					<div class="mt-2 flex gap-2">
						<input bind:value={cancelReason} placeholder="Priežastis" class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5" />
						<button type="button" disabled={busy || !cancelReason.trim()} onclick={() => confirm('Atšaukti rezervaciją?') && act(() => rentalCancel(d.id, cancelReason), 'Rezervacija atšaukta')} class="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500 disabled:opacity-50">Atšaukti</button>
					</div>
				</details>
			{/if}
		</div>
	{/if}
</Modal>

<Modal bind:open={newOpen} title="Nauja rezervacija" subtitle="Telefonu ar parduotuvėje: patvirtinama iš karto, mokama atsiimant.">
	<div class="space-y-3 text-sm">
		<div class="grid grid-cols-2 gap-3">
			<label class="block"><span class={lbl}>Daiktas</span>
				<select bind:value={nb.item_id} onchange={() => ((nb.unit_id = null), refreshQuote())} class={field}>
					{#each items as it (it.id)}<option value={it.id}>{it.name}</option>{/each}
				</select>
			</label>
			<label class="block"><span class={lbl}>Vienetas</span>
				<select bind:value={nb.unit_id} onchange={refreshQuote} class={field}>
					<option value={null}>Bet kuris laisvas</option>
					{#each nbItem?.units.filter((u) => u.status === 'active') ?? [] as u (u.id)}<option value={u.id}>{u.label}</option>{/each}
				</select>
			</label>
			<label class="block"><span class={lbl}>Atsiėmimas</span><input type="datetime-local" step="1800" bind:value={nb.pickup_at} onchange={refreshQuote} class={field} /></label>
			<label class="block"><span class={lbl}>Grąžinimas</span><input type="datetime-local" step="1800" bind:value={nb.return_at} onchange={refreshQuote} class={field} /></label>
		</div>
		{#if quoteError}
			<p class="rounded-lg bg-rose-50 p-2 text-rose-700">{quoteError}</p>
		{:else if quote}
			<p class="rounded-lg bg-emerald-50 p-2 text-emerald-800">{quote.days} par. · {money(quote.price_gross)} · užstatas {money(quote.deposit_gross)}</p>
		{/if}
		<div class="grid grid-cols-2 gap-3">
			<label class="block"><span class={lbl}>Vardas, pavardė</span><input bind:value={nb.full_name} class={field} /></label>
			<label class="block"><span class={lbl}>Telefonas</span><input bind:value={nb.phone} class={field} /></label>
		</div>
		<label class="block"><span class={lbl}>El. paštas (patvirtinimui)</span><input type="email" bind:value={nb.email} class={field} /></label>
		<label class="block"><span class={lbl}>Vidinė pastaba</span><input bind:value={nb.staff_notes} class={field} /></label>
	</div>
	{#snippet footer()}
		<button type="button" onclick={() => (newOpen = false)} class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Atšaukti</button>
		<button type="button" onclick={createNew} disabled={busy || !quote?.available || !nb.full_name.trim() || !nb.email.trim()} class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Rezervuoti</button>
	{/snippet}
</Modal>
