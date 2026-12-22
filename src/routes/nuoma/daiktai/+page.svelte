<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Plus } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import { createRentalItem, fetchRentalItems, type OpsShop, type RentalItemRow } from '#lib/api/client';
	import { errorText, loadRentalShops, money, rememberShop, UNIT_STATUS } from '#lib/rentals';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let loading = $state(true);
	let shops = $state<OpsShop[]>([]);
	let shopId = $state<number | null>(null);
	let rows = $state<RentalItemRow[]>([]);
	let modalOpen = $state(false);
	let saving = $state(false);
	let form = $state({ name: '', deposit_gross: '' });

	async function load() {
		if (shopId === null) return;
		loading = true;
		try {
			rows = await fetchRentalItems(shopId);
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

	async function create() {
		if (shopId === null) return;
		saving = true;
		try {
			const item = await createRentalItem(shopId, {
				name: form.name,
				slug: '',
				short_description: '',
				description: '',
				specs: [],
				deposit_gross: form.deposit_gross,
				min_days: 1,
				max_days: 14,
				buffer_minutes: 60,
				is_active: false,
				sort_order: rows.length,
				seo_title: '',
				seo_description: '',
				source_product_id: null
			});
			await goto(`/nuoma/daiktai/${item.id}`);
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko sukurti'));
		} finally {
			saving = false;
		}
	}

	function priceSummary(r: RentalItemRow): string {
		return r.prices.map((p) => `${p.days} d. – ${money(p.price_gross)}`).join(' · ') || 'Kainų nėra';
	}
</script>

<div class="space-y-4">
	<PageHeader title="Nuomos daiktai" subtitle="Nuomos turinys atskiras nuo pardavimo prekių: aprašymą ir nuotraukas galima vieną kartą nukopijuoti iš prekės ir toliau taisyti atskirai.">
		{#snippet actions()}
			{#if shops.length > 1}
				<select bind:value={shopId} onchange={() => (rememberShop(shopId), load())} class="rounded-lg border border-slate-300 px-3 py-2 text-sm">
					{#each shops as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			{/if}
			<button type="button" onclick={() => ((form = { name: '', deposit_gross: '' }), (modalOpen = true))} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Naujas daiktas</button>
		{/snippet}
	</PageHeader>

	<section class="overflow-hidden rounded-xl border border-slate-200 bg-white">
		{#if loading}
			<div class="p-10"><Spinner label="Kraunama…" /></div>
		{:else if !rows.length}
			<EmptyState title="Nuomos daiktų dar nėra" />
		{:else}
			<table class="w-full text-sm">
				<thead class="bg-slate-50 text-left text-xs text-slate-500">
					<tr><th class="px-4 py-2"></th><th class="px-2 py-2">Daiktas</th><th class="px-2 py-2">Kainos</th><th class="px-2 py-2">Užstatas</th><th class="px-2 py-2">Vienetai</th><th class="px-4 py-2">Būsena</th></tr>
				</thead>
				<tbody>
					{#each rows as r (r.id)}
						<tr class="cursor-pointer border-t border-slate-100 hover:bg-slate-50" onclick={() => goto(`/nuoma/daiktai/${r.id}`)}>
							<td class="w-16 px-4 py-2">
								{#if r.image_url}<img src={r.image_url} alt="" class="h-12 w-12 rounded-lg object-cover" />{:else}<div class="h-12 w-12 rounded-lg bg-slate-100"></div>{/if}
							</td>
							<td class="px-2 py-2"><a href={`/nuoma/daiktai/${r.id}`} class="font-medium text-slate-900 hover:text-sky-700">{r.name}</a><div class="font-mono text-xs text-slate-400">/nuoma/{r.slug}</div></td>
							<td class="px-2 py-2 text-xs text-slate-600">{priceSummary(r)}</td>
							<td class="px-2 py-2 whitespace-nowrap">{money(r.deposit_gross)}</td>
							<td class="px-2 py-2">
								<div class="flex flex-wrap gap-1">
									{#each r.units as u (u.id)}<Badge label={`${u.label}${u.status !== 'active' ? ` · ${UNIT_STATUS[u.status].label}` : ''}`} tone={UNIT_STATUS[u.status].tone} />{:else}<span class="text-xs text-amber-600">Nėra vienetų</span>{/each}
								</div>
							</td>
							<td class="px-4 py-2"><Badge label={r.is_active ? 'Rodomas' : 'Paslėptas'} tone={r.is_active ? 'emerald' : 'slate'} /></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
</div>

<Modal bind:open={modalOpen} title="Naujas nuomos daiktas" subtitle="Kitus duomenis (kainas, vienetus, nuotraukas) įvesite kitame žingsnyje.">
	<div class="space-y-3 text-sm">
		<label class="block"><span class="text-xs font-medium text-slate-600">Pavadinimas</span><input bind:value={form.name} placeholder="Boatman Actor Pro MK4" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		<label class="block"><span class="text-xs font-medium text-slate-600">Užstatas, €</span><input bind:value={form.deposit_gross} inputmode="decimal" placeholder="300" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
	</div>
	{#snippet footer()}
		<button type="button" onclick={() => (modalOpen = false)} class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Atšaukti</button>
		<button type="button" onclick={create} disabled={saving || !form.name.trim() || !form.deposit_gross} class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Sukurti</button>
	{/snippet}
</Modal>
