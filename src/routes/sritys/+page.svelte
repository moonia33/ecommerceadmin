<script lang="ts">
	import { onMount } from 'svelte';
	import { Plus } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { fetchActivities, mediaUrl, type ActivityDetail } from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let loading = $state(true);
	let rows = $state<ActivityDetail[]>([]);

	const tree = $derived(
		rows
			.filter((r) => !r.parent_id)
			.flatMap((area) => [area, ...rows.filter((r) => r.parent_id === area.id)])
	);

	onMount(async () => {
		try {
			rows = await fetchActivities();
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko įkelti');
		} finally {
			loading = false;
		}
	});
</script>

<div class="space-y-4">
	<PageHeader title="Sritys ir veiklos" subtitle="„Pagal veiklą“: sritis (pvz. Žvejyba) → veikla (pvz. Karpinė). Priskyrimo taisyklės – Django admine.">
		{#snippet actions()}
			<a href="/sritys/nauja" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Nauja</a>
		{/snippet}
	</PageHeader>

	<div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
		{#if loading}
			<div class="p-10"><Spinner label="Kraunama…" /></div>
		{:else if !tree.length}
			<EmptyState title="Sričių nėra" />
		{:else}
			<table class="w-full text-sm">
				<thead class="bg-slate-50 text-left text-xs text-slate-500 uppercase">
					<tr><th class="px-4 py-2"></th><th class="px-4 py-2">Pavadinimas</th><th class="px-4 py-2">Kodas</th><th class="px-4 py-2">Prekės</th><th class="px-4 py-2">Vertimai</th><th class="px-4 py-2">Būsena</th></tr>
				</thead>
				<tbody>
					{#each tree as row (row.id)}
						<tr class={`border-t border-slate-100 hover:bg-slate-50 ${row.parent_id ? '' : 'bg-slate-50/60'}`}>
							<td class="w-20 px-4 py-2">
								{#if row.image}<img src={mediaUrl(row.image)} alt="" class="h-10 w-16 rounded object-cover" />{:else}<div class="h-10 w-16 rounded bg-slate-100"></div>{/if}
							</td>
							<td class={`px-4 py-2 ${row.parent_id ? 'pl-10' : 'font-semibold'}`}>
								<a href="/sritys/{row.id}" class="text-sky-700 hover:underline">{row.name}</a>
								{#if !row.parent_id}<span class="ml-1 text-xs font-normal text-slate-400">sritis</span>{/if}
							</td>
							<td class="px-4 py-2 font-mono text-xs text-slate-500">{row.code}</td>
							<td class="px-4 py-2">
								{row.product_count}
								{#if row.parent_id && row.product_count < row.min_products}<span class="ml-1 text-xs text-amber-600" title="Fronte nerodoma, kol prekių mažiau nei {row.min_products}">(&lt; {row.min_products})</span>{/if}
							</td>
							<td class="px-4 py-2 text-xs uppercase">{['lt', ...row.languages].join(', ')}</td>
							<td class="px-4 py-2"><Badge label={row.is_active ? 'Aktyvi' : 'Išjungta'} tone={row.is_active ? 'emerald' : 'slate'} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</div>
