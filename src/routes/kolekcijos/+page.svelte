<script lang="ts">
	import { onMount } from 'svelte';
	import { Plus } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { fetchProductGroups, mediaUrl, type ProductGroup } from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let loading = $state(true);
	let rows = $state<ProductGroup[]>([]);

	onMount(async () => {
		try {
			rows = await fetchProductGroups();
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko įkelti');
		} finally {
			loading = false;
		}
	});
</script>

<div class="space-y-4">
	<PageHeader title="Kolekcijos" subtitle="Teminiai prekių rinkiniai (/kolekcijos/…): hero paveikslas, trumpas tekstas, vertimai.">
		{#snippet actions()}
			<a href="/kolekcijos/nauja" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Nauja kolekcija</a>
		{/snippet}
	</PageHeader>

	<div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
		{#if loading}
			<div class="p-10"><Spinner label="Kraunama…" /></div>
		{:else if !rows.length}
			<EmptyState title="Kolekcijų nėra" />
		{:else}
			<table class="w-full text-sm">
				<thead class="bg-slate-50 text-left text-xs text-slate-500 uppercase">
					<tr><th class="px-4 py-2"></th><th class="px-4 py-2">Pavadinimas</th><th class="px-4 py-2">Adresas</th><th class="px-4 py-2">Prekės</th><th class="px-4 py-2">Vertimai</th><th class="px-4 py-2">Būsena</th></tr>
				</thead>
				<tbody>
					{#each rows as row (row.id)}
						{@const hero = row.hero_image ? mediaUrl(row.hero_image) : row.hero_image_url}
						<tr class="border-t border-slate-100 hover:bg-slate-50">
							<td class="w-20 px-4 py-2">
								{#if hero}<img src={hero} alt="" class="h-10 w-16 rounded object-cover" />{:else}<div class="h-10 w-16 rounded bg-slate-100"></div>{/if}
							</td>
							<td class="px-4 py-2"><a href="/kolekcijos/{row.id}" class="font-medium text-sky-700 hover:underline">{row.name}</a></td>
							<td class="px-4 py-2 font-mono text-xs text-slate-500">/kolekcijos/{row.code}</td>
							<td class="px-4 py-2">{row.product_count}</td>
							<td class="px-4 py-2 text-xs uppercase">{['lt', ...row.translations.map((t) => t.language_code)].join(', ')}</td>
							<td class="px-4 py-2"><Badge label={row.is_active ? 'Rodoma' : 'Paslėpta'} tone={row.is_active ? 'emerald' : 'slate'} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</div>
