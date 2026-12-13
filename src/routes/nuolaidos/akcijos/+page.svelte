<script lang="ts">
	import { onMount } from 'svelte';
	import { Copy, Plus, Search } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Pagination from '#lib/components/Pagination.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { ApiError, fetchPromoRules, updatePromoRule, type OpsPromoRule, type PromoStatus } from '#lib/api/client';
	import { PROMO_STATUS_OPTIONS, PROMO_STATUS_TONE, discountLabel, inputClass, periodLabel, targetSummary } from '#lib/promotions';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const PAGE_SIZE = 50;
	const STATUS_OPTIONS = PROMO_STATUS_OPTIONS.filter((o) => o.value !== 'used_up');

	let loading = $state(true);
	let rows = $state<OpsPromoRule[]>([]);
	let total = $state(0);
	let page = $state(1);
	let q = $state('');
	let status = $state<'' | PromoStatus>('');
	let busyId = $state<number | null>(null);

	async function load(pageNum = page) {
		loading = true;
		try {
			const res = await fetchPromoRules({ q: q.trim(), status, page: pageNum, page_size: PAGE_SIZE });
			rows = res.results;
			total = res.total_count;
			page = res.page;
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko įkelti akcijų.');
		} finally {
			loading = false;
		}
	}

	async function toggle(r: OpsPromoRule) {
		busyId = r.id;
		try {
			const saved = await updatePromoRule(r.id, { is_active: !r.is_active });
			rows = rows.map((x) => (x.id === saved.id ? saved : x));
			pushToast('success', saved.is_active ? `Akcija „${saved.name}“ įjungta` : `Akcija „${saved.name}“ išjungta`);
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

<PageHeader title="Akcijos" subtitle="Automatinės nuolaidos – taikomos kainoms be kodo. Sumos – be PVM.">
	{#snippet actions()}
		<a href="/nuolaidos/akcijos/nauja" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Nauja akcija</a>
	{/snippet}
</PageHeader>

<section class="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
	<div class="flex flex-wrap gap-1" role="tablist" aria-label="Būsena">
		{#each STATUS_OPTIONS as opt (opt.value)}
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
		<input class={`${inputClass} pl-9`} placeholder="Ieškoti pagal pavadinimą" bind:value={q} onkeydown={(e) => e.key === 'Enter' && load(1)} />
	</div>
</section>

<section class="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
	{#if loading}
		<Spinner label="Kraunamos akcijos…" />
	{:else if !rows.length}
		<EmptyState title="Akcijų nerasta" hint={status || q ? 'Pakeiskite filtrą arba paiešką.' : 'Sukurkite pirmą akciją.'} />
	{:else}
		<div class="overflow-x-auto">
			<table class="min-w-full text-left text-sm">
				<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
					<tr>
						<th class="px-4 py-3 font-medium">Akcija</th>
						<th class="px-4 py-3 font-medium">Nuolaida</th>
						<th class="px-4 py-3 font-medium">Kam taikoma</th>
						<th class="px-4 py-3 font-medium">Galioja</th>
						<th class="px-4 py-3 font-medium">Būsena</th>
						<th class="px-4 py-3"></th>
					</tr>
				</thead>
				<tbody>
					{#each rows as r (r.id)}
						<tr class="border-t border-slate-100 align-top hover:bg-slate-50">
							<td class="px-4 py-3">
								<a href="/nuolaidos/akcijos/{r.id}" class="font-semibold text-sky-700 hover:underline">{r.name}</a>
								<div class="text-xs text-slate-400">
									Prioritetas {r.priority}{r.shop_name ? ` · ${r.shop_name}` : ''}{r.customer_group_names.length ? ` · ${r.customer_group_names.join(', ')}` : ''}
								</div>
							</td>
							<td class="px-4 py-3 font-semibold whitespace-nowrap text-slate-800">{discountLabel(r)}</td>
							<td class="max-w-md px-4 py-3 text-slate-600">{targetSummary(r.groups)}</td>
							<td class="px-4 py-3 whitespace-nowrap text-slate-600">{periodLabel(r.start_at, r.end_at)}</td>
							<td class="px-4 py-3"><Badge label={r.status_label} tone={PROMO_STATUS_TONE[r.status]} /></td>
							<td class="px-4 py-3 text-right whitespace-nowrap">
								<a href="/nuolaidos/akcijos/nauja?is={r.id}" class="mr-1 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50" title="Sukurti naują akciją su tokiais pat nustatymais"><Copy size={13} /> Kopijuoti</a>
								<button
									type="button"
									disabled={busyId === r.id}
									class={`rounded-lg border px-2.5 py-1.5 text-xs disabled:opacity-50 ${r.is_active ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}`}
									onclick={() => void toggle(r)}
								>
									{r.is_active ? 'Išjungti' : 'Įjungti'}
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
