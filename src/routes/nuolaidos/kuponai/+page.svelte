<script lang="ts">
	import { onMount } from 'svelte';
	import { Copy, Plus, Search } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { ApiError, fetchCoupons, updateCoupon, type OpsCoupon, type PromoStatus } from '#lib/api/client';
	import { PROMO_STATUS_OPTIONS, PROMO_STATUS_TONE, discountLabel, inputClass, periodLabel } from '#lib/promotions';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const PAGE_SIZE = 50;

	let loading = $state(true);
	let rows = $state<OpsCoupon[]>([]);
	let total = $state(0);
	let page = $state(1);
	let q = $state('');
	let status = $state<'' | PromoStatus>('');
	let busyId = $state<number | null>(null);

	async function load(pageNum = page) {
		loading = true;
		try {
			const res = await fetchCoupons({ q: q.trim(), status, page: pageNum, page_size: PAGE_SIZE });
			rows = res.results;
			total = res.total_count;
			page = res.page;
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko įkelti kuponų.');
		} finally {
			loading = false;
		}
	}

	async function toggle(c: OpsCoupon) {
		busyId = c.id;
		try {
			const saved = await updateCoupon(c.id, { is_active: !c.is_active });
			rows = rows.map((r) => (r.id === saved.id ? saved : r));
			pushToast('success', saved.is_active ? `Kuponas ${saved.code.toUpperCase()} įjungtas` : `Kuponas ${saved.code.toUpperCase()} išjungtas`);
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko pakeisti.');
		} finally {
			busyId = null;
		}
	}

	function setStatus(value: '' | PromoStatus) {
		status = value;
		void load(1);
	}

	onMount(() => void load(1));
</script>

<PageHeader title="Kuponai" subtitle="Nuolaidų kodai, kuriuos klientas įveda krepšelyje. Sumos – be PVM.">
	{#snippet actions()}
		<a href="/nuolaidos/kuponai/naujas" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Naujas kuponas</a>
	{/snippet}
</PageHeader>

<section class="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
	<div class="flex flex-wrap gap-1" role="tablist" aria-label="Būsena">
		{#each PROMO_STATUS_OPTIONS as opt (opt.value)}
			<button
				type="button"
				role="tab"
				aria-selected={status === opt.value}
				class={`rounded-full px-3 py-1.5 text-sm ${status === opt.value ? 'bg-sky-600 font-semibold text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
				onclick={() => setStatus(opt.value)}
			>
				{opt.label}
			</button>
		{/each}
	</div>
	<div class="relative min-w-56 flex-1">
		<Search size={16} class="pointer-events-none absolute top-3 left-3 text-slate-400" />
		<input class={`${inputClass} pl-9`} placeholder="Ieškoti pagal kodą ar pavadinimą" bind:value={q} onkeydown={(e) => e.key === 'Enter' && load(1)} />
	</div>
</section>

<section class="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
	{#if loading}
		<Spinner label="Kraunami kuponai…" />
	{:else if !rows.length}
		<EmptyState title="Kuponų nerasta" hint={status || q ? 'Pakeiskite filtrą arba paiešką.' : 'Sukurkite pirmą kuponą.'} />
	{:else}
		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Kodas</th>
						<th class="px-4 py-3 font-medium">Nuolaida</th>
						<th class="px-4 py-3 font-medium">Panaudota</th>
						<th class="px-4 py-3 font-medium">Galioja</th>
						<th class="px-4 py-3 font-medium">Būsena</th>
						<th class="px-4 py-3"></th>
					</tr>
				</thead>
				<tbody>
					{#each rows as c (c.id)}
						<tr class="border-t border-slate-100 hover:bg-slate-50">
							<td class="px-4 py-3">
								<a href="/nuolaidos/kuponai/{c.id}" class="font-mono font-semibold text-sky-700 hover:underline">{c.code.toUpperCase()}</a>
								{#if c.name}<div class="text-xs text-slate-400">{c.name}</div>{/if}
							</td>
							<td class="px-4 py-3 text-slate-800">
								<div class="flex flex-wrap items-center gap-1.5">
									{#if discountLabel(c)}<span class="font-semibold">{discountLabel(c)}</span>{/if}
									{#if c.free_shipping}<Badge label="Nemokamas pristatymas" tone="cyan" />{/if}
								</div>
								{#if !c.apply_on_discounted_items}<div class="text-xs text-slate-400">Netaikoma nupigintoms</div>{/if}
							</td>
							<td class="px-4 py-3 text-slate-700">
								{c.times_redeemed} / {c.usage_limit_total ?? '∞'}
								{#if c.usage_limit_per_user}<div class="text-xs text-slate-400">klientui {c.usage_limit_per_user} k.</div>{/if}
							</td>
							<td class="px-4 py-3 text-slate-600">{periodLabel(c.start_at, c.end_at)}</td>
							<td class="px-4 py-3"><Badge label={c.status_label} tone={PROMO_STATUS_TONE[c.status]} /></td>
							<td class="px-4 py-3 text-right whitespace-nowrap">
								<a href="/nuolaidos/kuponai/naujas?is={c.id}" class="mr-1 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50" title="Sukurti naują kuponą su tokiais pat nustatymais"><Copy size={13} /> Kopijuoti</a>
								<button
									type="button"
									disabled={busyId === c.id}
									class={`rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-50 ${c.is_active ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}
									onclick={() => void toggle(c)}
								>
									{c.is_active ? 'Išjungti' : 'Įjungti'}
								</button>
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
