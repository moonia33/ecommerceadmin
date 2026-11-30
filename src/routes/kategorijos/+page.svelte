<script lang="ts">
	import { onMount } from 'svelte';
	import { Plus } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { fetchCategories, mediaUrl, type CategoryRow } from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let loading = $state(true);
	let rows = $state<CategoryRow[]>([]);
	let query = $state('');

	const visible = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return rows;
		return rows.filter((r) => r.name.toLowerCase().includes(q) || r.slug.includes(q));
	});

	onMount(async () => {
		try {
			rows = await fetchCategories();
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko įkelti');
		} finally {
			loading = false;
		}
	});
</script>

<div class="space-y-4">
	<PageHeader title="Kategorijos" subtitle="Prekių kategorijų medis (/k/…): tekstai, SEO, paveikslai, vertimai.">
		{#snippet actions()}
			<a href="/kategorijos/nauja" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Nauja kategorija</a>
		{/snippet}
	</PageHeader>

	<input bind:value={query} placeholder="Ieškoti pagal pavadinimą ar adresą" class="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />

	<div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
		{#if loading}
			<div class="p-10"><Spinner label="Kraunama…" /></div>
		{:else if !visible.length}
			<EmptyState title="Kategorijų nėra" />
		{:else}
			<table class="w-full text-sm">
				<thead class="bg-slate-50 text-left text-xs text-slate-500 uppercase">
					<tr><th class="px-4 py-2"></th><th class="px-4 py-2">Pavadinimas</th><th class="px-4 py-2">Adresas</th><th class="px-4 py-2">Prekės</th><th class="px-4 py-2">Vertimai</th><th class="px-4 py-2">Būsena</th></tr>
				</thead>
				<tbody>
					{#each visible as row (row.id)}
						<tr class="border-t border-slate-100 hover:bg-slate-50">
							<td class="w-20 px-4 py-2">
								{#if row.thumbnail}<img src={mediaUrl(row.thumbnail)} alt="" class="h-10 w-16 rounded object-cover" />{:else}<div class="h-10 w-16 rounded bg-slate-100"></div>{/if}
							</td>
							<td class="px-4 py-2" style:padding-left={`${1 + row.level * 1.25}rem`}>
								<a href="/kategorijos/{row.id}" class="font-medium text-sky-700 hover:underline">{row.name}</a>
							</td>
							<td class="px-4 py-2 font-mono text-xs text-slate-500">/k/{row.slug}</td>
							<td class="px-4 py-2">{row.product_count}</td>
							<td class="px-4 py-2 text-xs uppercase">{['lt', ...row.languages].join(', ')}</td>
							<td class="px-4 py-2"><Badge label={row.is_active ? 'Rodoma' : 'Paslėpta'} tone={row.is_active ? 'emerald' : 'slate'} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</div>
