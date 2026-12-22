<script lang="ts">
	import { onMount } from 'svelte';
	import { Plus, Trash2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		createRentalBlackout,
		deleteRentalBlackout,
		fetchRentalBlackouts,
		fetchRentalSettings,
		saveRentalSettings,
		type OpsShop,
		type RentalBlackout,
		type RentalSettings
	} from '#lib/api/client';
	import { errorText, loadRentalShops, rememberShop, WEEKDAYS } from '#lib/rentals';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let loading = $state(true);
	let saving = $state(false);
	let shops = $state<OpsShop[]>([]);
	let shopId = $state<number | null>(null);
	let cfg = $state<RentalSettings | null>(null);
	let blackouts = $state<RentalBlackout[]>([]);
	let newBlackout = $state({ starts_on: '', ends_on: '', reason: '' });

	async function load() {
		if (shopId === null) return;
		loading = true;
		try {
			[cfg, blackouts] = await Promise.all([fetchRentalSettings(shopId), fetchRentalBlackouts(shopId)]);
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

	function changeShop() {
		rememberShop(shopId);
		load();
	}

	function toggleDay(i: number) {
		if (!cfg) return;
		cfg.working_weekdays = cfg.working_weekdays.includes(i)
			? cfg.working_weekdays.filter((d) => d !== i)
			: [...cfg.working_weekdays, i].sort();
	}

	async function save() {
		if (!cfg || shopId === null) return;
		const target = shopId;
		saving = true;
		try {
			const { shop_id: _ignored, ...payload } = cfg;
			const saved = await saveRentalSettings(target, payload);
			if (shopId === target) cfg = saved;
			pushToast('success', 'Nustatymai išsaugoti');
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko išsaugoti'));
		} finally {
			saving = false;
		}
	}

	async function addBlackout() {
		if (shopId === null || !newBlackout.starts_on) return;
		try {
			const row = await createRentalBlackout(shopId, {
				...newBlackout,
				ends_on: newBlackout.ends_on || newBlackout.starts_on
			});
			blackouts = [...blackouts, row].sort((a, b) => a.starts_on.localeCompare(b.starts_on));
			newBlackout = { starts_on: '', ends_on: '', reason: '' };
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko pridėti'));
		}
	}

	async function removeBlackout(id: number) {
		try {
			await deleteRentalBlackout(id);
			blackouts = blackouts.filter((b) => b.id !== id);
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko ištrinti'));
		}
	}
</script>

<div class="space-y-4">
	<PageHeader title="Nuomos nustatymai" subtitle="Atsiėmimo ir grąžinimo laikas, rezervacijos taisyklės ir uždarytos dienos. Valstybinės šventės imamos iš pristatymo kalendoriaus automatiškai.">
		{#snippet actions()}
			{#if shops.length > 1}
				<select bind:value={shopId} onchange={changeShop} class="rounded-lg border border-slate-300 px-3 py-2 text-sm">
					{#each shops as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			{/if}
		{/snippet}
	</PageHeader>

	{#if loading || !cfg}
		<div class="rounded-xl border border-slate-200 bg-white p-10"><Spinner label="Kraunama…" /></div>
	{:else}
		<section class="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-sm">
			<label class="flex items-center gap-2 font-medium"><input type="checkbox" bind:checked={cfg.is_enabled} /> Nuoma įjungta šioje parduotuvėje</label>
			<div>
				<span class="text-xs font-medium text-slate-600">Darbo dienos</span>
				<div class="mt-1 flex flex-wrap gap-1.5">
					{#each WEEKDAYS as label, i (label)}
						<button type="button" onclick={() => toggleDay(i)} class="w-10 rounded-lg border px-2 py-1.5 text-xs font-semibold {cfg.working_weekdays.includes(i) ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}">{label}</button>
					{/each}
				</div>
			</div>
			<div class="grid gap-3 sm:grid-cols-3">
				<label class="block"><span class="text-xs font-medium text-slate-600">Nuo</span><input type="time" bind:value={cfg.open_time} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
				<label class="block"><span class="text-xs font-medium text-slate-600">Iki</span><input type="time" bind:value={cfg.close_time} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
				<label class="block"><span class="text-xs font-medium text-slate-600">Laiko žingsnis</span>
					<select bind:value={cfg.slot_minutes} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
						<option value={15}>15 min.</option><option value={30}>30 min.</option><option value={60}>60 min.</option>
					</select>
				</label>
				<label class="block"><span class="text-xs font-medium text-slate-600">Neapmokėta rezervacija laikoma (min.)</span><input type="number" min="10" max="240" bind:value={cfg.hold_minutes} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
				<label class="block"><span class="text-xs font-medium text-slate-600">Užsakyti internetu likus bent (min.)</span><input type="number" min="0" bind:value={cfg.min_lead_minutes} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
				<label class="block"><span class="text-xs font-medium text-slate-600">Rezervuoti į priekį (d.)</span><input type="number" min="1" max="365" bind:value={cfg.max_advance_days} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
			</div>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="block"><span class="text-xs font-medium text-slate-600">Atsiėmimo vieta (rodoma pirkėjui ir laiškuose)</span><input bind:value={cfg.pickup_address} placeholder="Radvilėnų pl. 1E, Kaunas" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
				<label class="block"><span class="text-xs font-medium text-slate-600">Pranešimai darbuotojams (el. paštas)</span><input type="email" bind:value={cfg.staff_email} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
			</div>
			<div class="flex justify-end">
				<button type="button" onclick={save} disabled={saving} class="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Išsaugoti</button>
			</div>
		</section>

		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
			<header class="border-b border-slate-100 px-5 py-3">
				<h2 class="font-semibold text-slate-900">Uždarytos dienos</h2>
				<p class="text-xs text-slate-500">Atostogos, inventorizacija ir pan. Šiomis dienomis atsiimti ir grąžinti negalima.</p>
			</header>
			<div class="flex flex-wrap items-end gap-2 border-b border-slate-100 px-5 py-3">
				<label class="block"><span class="text-xs text-slate-600">Nuo</span><input type="date" bind:value={newBlackout.starts_on} class="mt-1 rounded-lg border border-slate-300 px-3 py-1.5" /></label>
				<label class="block"><span class="text-xs text-slate-600">Iki</span><input type="date" bind:value={newBlackout.ends_on} class="mt-1 rounded-lg border border-slate-300 px-3 py-1.5" /></label>
				<label class="block flex-1"><span class="text-xs text-slate-600">Priežastis</span><input bind:value={newBlackout.reason} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5" /></label>
				<button type="button" onclick={addBlackout} disabled={!newBlackout.starts_on} class="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Plus size={14} /> Pridėti</button>
			</div>
			{#each blackouts as b (b.id)}
				<div class="flex items-center gap-3 border-t border-slate-100 px-5 py-2 first:border-t-0">
					<span class="font-mono text-xs">{b.starts_on}{b.ends_on !== b.starts_on ? ` – ${b.ends_on}` : ''}</span>
					<span class="flex-1 text-slate-600">{b.reason}</span>
					<button type="button" onclick={() => removeBlackout(b.id)} class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Ištrinti"><Trash2 size={16} /></button>
				</div>
			{:else}
				<p class="px-5 py-4 text-slate-500">Uždarytų dienų nėra.</p>
			{/each}
		</section>
	{/if}
</div>
