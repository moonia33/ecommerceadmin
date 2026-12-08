<script lang="ts">
	import { onMount } from 'svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { ApiError, fetchWarehouses, updateWarehouse, type OpsWarehouse } from '#lib/api/client';
	import { FULFILLMENT_ROUTE, fulfillmentRouteLabel } from '#lib/labels';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let warehouses = $state<OpsWarehouse[]>([]);
	let loading = $state(true);
	let savingId = $state<number | null>(null);
	let routes = $state<Record<number, string>>({});
	let urls = $state<Record<number, string>>({});

	function reset(list: OpsWarehouse[]) {
		warehouses = list;
		routes = Object.fromEntries(list.map((w) => [w.id, w.fulfillment_route ?? '']));
		urls = Object.fromEntries(list.map((w) => [w.id, w.supplier_search_url ?? '']));
	}

	const dirty = (w: OpsWarehouse) =>
		(routes[w.id] ?? '') !== (w.fulfillment_route ?? '') ||
		(urls[w.id] ?? '') !== (w.supplier_search_url ?? '');

	async function save(w: OpsWarehouse) {
		savingId = w.id;
		try {
			const updated = await updateWarehouse(w.id, {
				fulfillment_route: routes[w.id] ?? '',
				supplier_search_url: (urls[w.id] ?? '').trim()
			});
			warehouses = warehouses.map((x) => (x.id === w.id ? updated : x));
			routes[w.id] = updated.fulfillment_route ?? '';
			urls[w.id] = updated.supplier_search_url ?? '';
			pushToast('success', `Sandėlis ${updated.name || updated.code} išsaugotas`);
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko išsaugoti.');
		} finally {
			savingId = null;
		}
	}

	onMount(() => {
		fetchWarehouses(true)
			.then(reset)
			.catch((e) =>
				pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko įkelti sandėlių.')
			)
			.finally(() => (loading = false));
	});

	const inputClass =
		'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none';
</script>

<PageHeader
	title="Sandėliai"
	subtitle="Kaip siunčiama iš kiekvieno sandėlio ir kur ieškoti prekės pas tiekėją"
/>

{#if loading}
	<div class="mt-10 flex justify-center"><Spinner /></div>
{:else}
	<section class="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
		<table class="min-w-full divide-y divide-slate-200 text-sm">
			<thead class="bg-slate-50 text-left text-xs tracking-wide text-slate-500 uppercase">
				<tr>
					<th class="px-4 py-3 font-medium">Sandėlis</th>
					<th class="px-4 py-3 font-medium">Kaip siunčiama</th>
					<th class="px-4 py-3 font-medium">Paieška pas tiekėją</th>
					<th class="px-4 py-3"></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-100">
				{#each warehouses as w (w.id)}
					<tr class="align-top">
						<td class="px-4 py-3">
							<div class="font-semibold text-slate-900">{w.name || w.code}</div>
							<div class="text-xs text-slate-400">
								{w.code} · {w.kind === 'remote' ? 'tiekėjo' : 'vietinis'}
							</div>
						</td>
						<td class="px-4 py-3">
							<select
								class={inputClass}
								bind:value={routes[w.id]}
								aria-label={`Kaip siunčiama iš ${w.code}`}
							>
								<option value="">
									Pagal sandėlio tipą ({fulfillmentRouteLabel(
										w.kind === 'remote' ? 'via_local' : 'own_stock'
									)})
								</option>
								{#each Object.entries(FULFILLMENT_ROUTE) as [value, label] (value)}
									<option {value}>{label}</option>
								{/each}
							</select>
						</td>
						<td class="px-4 py-3">
							<input
								class={inputClass}
								placeholder="https://b2b.tiekejas.lt/search?q={'{code}'}"
								bind:value={urls[w.id]}
								aria-label={`Paieškos nuoroda ${w.code}`}
							/>
							<p class="mt-1 text-xs text-slate-400">
								<code>{'{code}'}</code> pakeičiamas tiekėjo prekės kodu.
							</p>
						</td>
						<td class="px-4 py-3 text-right">
							<button
								type="button"
								class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
								disabled={!dirty(w) || savingId === w.id}
								onclick={() => save(w)}
							>
								Išsaugoti
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/if}
