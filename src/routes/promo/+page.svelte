<script lang="ts">
	import { onMount } from 'svelte';
	import { ExternalLink, Pencil, Plus, Trash2 } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		deletePromoMessage,
		fetchPromoMessages,
		savePromoMessage,
		setPromoMessageActive,
		type PromoMessage,
		type PromoShop,
		type PromoState
	} from '#lib/api/client';
	import type { BadgeTone } from '#lib/labels';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Form = {
		shop_id: number | null;
		link_url: string;
		open_new_tab: boolean;
		starts_at: string;
		ends_at: string;
		sort_order: number;
		is_active: boolean;
		texts: Record<string, string>;
	};

	const STATES: Record<PromoState, { label: string; tone: BadgeTone }> = {
		active: { label: 'Rodomas', tone: 'emerald' },
		scheduled: { label: 'Suplanuotas', tone: 'sky' },
		expired: { label: 'Pasibaigęs', tone: 'amber' },
		off: { label: 'Išjungtas', tone: 'slate' }
	};

	let loading = $state(true);
	let shops = $state<PromoShop[]>([]);
	let rows = $state<PromoMessage[]>([]);
	let modalOpen = $state(false);
	let editingId = $state<number | null>(null);
	let saving = $state(false);
	let busyId = $state<number | null>(null);
	let form = $state<Form>(empty(null));

	const groups = $derived(
		shops
			.map((shop) => ({ shop, messages: rows.filter((r) => r.shop_id === shop.id) }))
			.filter((g) => g.shop.id !== null || g.messages.length)
	);
	const formShop = $derived(shops.find((s) => s.id === form.shop_id));
	const formLanguages = $derived([
		...(formShop?.languages ?? []),
		...Object.keys(form.texts).filter((c) => form.texts[c] && !formShop?.languages.includes(c))
	]);

	function empty(shopId: number | null): Form {
		return { shop_id: shopId, link_url: '', open_new_tab: false, starts_at: '', ends_at: '', sort_order: 0, is_active: true, texts: {} };
	}

	function toLocal(iso: string | null): string {
		if (!iso) return '';
		const d = new Date(iso);
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function fromLocal(value: string): string | null {
		return value ? new Date(value).toISOString() : null;
	}

	function formatPeriod(m: PromoMessage): string {
		const fmt = (iso: string) => new Date(iso).toLocaleString('lt-LT', { dateStyle: 'short', timeStyle: 'short' });
		if (!m.starts_at && !m.ends_at) return 'Visada';
		return `${m.starts_at ? fmt(m.starts_at) : '…'} – ${m.ends_at ? fmt(m.ends_at) : '…'}`;
	}

	function textFor(m: PromoMessage, shop: PromoShop): { code: string; text: string } {
		const tr = shop.languages.map((c) => m.translations.find((t) => t.language_code === c)).find(Boolean) ?? m.translations[0];
		return { code: tr?.language_code ?? '', text: tr?.text ?? '' };
	}

	function missing(m: PromoMessage, shop: PromoShop): string[] {
		if (shop.id === null) return [];
		return shop.languages.filter((c) => !m.translations.some((t) => t.language_code === c));
	}

	async function load() {
		try {
			const res = await fetchPromoMessages();
			shops = res.shops;
			rows = res.results;
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko įkelti');
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function openNew(shopId: number | null) {
		editingId = null;
		form = empty(shopId);
		form.sort_order = rows.filter((r) => r.shop_id === shopId).length;
		modalOpen = true;
	}

	function openEdit(m: PromoMessage) {
		editingId = m.id;
		form = {
			shop_id: m.shop_id,
			link_url: m.link_url,
			open_new_tab: m.open_new_tab,
			starts_at: toLocal(m.starts_at),
			ends_at: toLocal(m.ends_at),
			sort_order: m.sort_order,
			is_active: m.is_active,
			texts: Object.fromEntries(m.translations.map((t) => [t.language_code, t.text]))
		};
		modalOpen = true;
	}

	function replace(updated: PromoMessage) {
		const i = rows.findIndex((r) => r.id === updated.id);
		rows = i >= 0 ? rows.with(i, updated) : [...rows, updated];
	}

	async function save() {
		saving = true;
		try {
			const languages = new Set([...formLanguages, ...Object.keys(form.texts)]);
			const saved = await savePromoMessage(editingId, {
				shop_id: form.shop_id,
				link_url: form.link_url.trim(),
				open_new_tab: form.open_new_tab,
				starts_at: fromLocal(form.starts_at),
				ends_at: fromLocal(form.ends_at),
				sort_order: Number(form.sort_order) || 0,
				is_active: form.is_active,
				translations: [...languages].map((code) => ({ language_code: code, text: form.texts[code] ?? '' }))
			});
			replace(saved);
			modalOpen = false;
			pushToast('success', 'Išsaugota – parduotuvėje matysis iš karto');
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	async function toggle(m: PromoMessage) {
		busyId = m.id;
		try {
			replace(await setPromoMessageActive(m.id, !m.is_active));
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko pakeisti');
		} finally {
			busyId = null;
		}
	}

	async function remove() {
		if (editingId === null || !confirm('Ištrinti šį pranešimą?')) return;
		saving = true;
		try {
			await deletePromoMessage(editingId);
			rows = rows.filter((r) => r.id !== editingId);
			modalOpen = false;
			pushToast('success', 'Ištrinta');
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko ištrinti');
		} finally {
			saving = false;
		}
	}
</script>

<div class="space-y-4">
	<PageHeader
		title="Promo juosta"
		subtitle="Siaura juosta virš parduotuvės meniu. Keli aktyvūs pranešimai keičiasi kas kelias sekundes. Pranešimas rodomas tik tomis kalbomis, kurioms įvestas tekstas."
	>
		{#snippet actions()}
			<button type="button" onclick={() => openNew(shops.find((s) => s.id !== null)?.id ?? null)} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Naujas pranešimas</button>
		{/snippet}
	</PageHeader>

	{#if loading}
		<div class="rounded-xl border border-slate-200 bg-white p-10"><Spinner label="Kraunama…" /></div>
	{:else}
		{#each groups as { shop, messages } (shop.id ?? 'all')}
			{@const lang = shop.languages[0]}
			{@const live = rows.filter((m) => (m.shop_id === shop.id || m.shop_id === null) && m.state === 'active' && m.translations.some((t) => t.language_code === lang && t.text))}
			<section class="overflow-hidden rounded-xl border border-slate-200 bg-white">
				<header class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
					<div>
						<h2 class="font-semibold text-slate-900">{shop.name}</h2>
						<p class="text-xs text-slate-500 uppercase">{shop.code ? `${shop.code} · ` : ''}{shop.languages.join(', ')}</p>
					</div>
					<button type="button" onclick={() => openNew(shop.id)} class="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"><Plus size={14} /> Pridėti</button>
				</header>
				{#if shop.id !== null}
					<div class="bg-slate-900 px-4 py-1.5 text-center text-xs text-white">
						{#if live.length}{live[0].translations.find((t) => t.language_code === lang)?.text}{#if live.length > 1}<span class="ml-2 text-slate-400">(+{live.length - 1} rotacijoje)</span>{/if}{:else}<span class="text-slate-400">Juosta tuščia – rodomas tik kalbų perjungiklis</span>{/if}
					</div>
				{/if}
				{#if !messages.length}
					<EmptyState title="Pranešimų nėra" />
				{:else}
					<table class="w-full text-sm">
						<tbody>
							{#each messages as m (m.id)}
								{@const main = textFor(m, shop)}
								{@const lacks = missing(m, shop)}
								<tr class="border-t border-slate-100 first:border-t-0 hover:bg-slate-50">
									<td class="w-14 px-4 py-2">
										<button
											type="button"
											role="switch"
											aria-checked={m.is_active}
											aria-label={m.is_active ? 'Išjungti' : 'Įjungti'}
											disabled={busyId === m.id}
											onclick={() => toggle(m)}
											class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 {m.is_active ? 'bg-emerald-500' : 'bg-slate-300'}"
										>
											<span class="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform {m.is_active ? 'translate-x-4.5' : 'translate-x-0.5'}"></span>
										</button>
									</td>
									<td class="px-2 py-2">
										<button type="button" onclick={() => openEdit(m)} class="text-left font-medium text-slate-900 hover:text-sky-700">{main.text || '—'}</button>
										<div class="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
											<span class="uppercase">{m.translations.map((t) => t.language_code).join(', ')}</span>
											{#if lacks.length}<span class="text-amber-600">nėra {lacks.join(', ').toUpperCase()} – ten nerodomas</span>{/if}
											{#if m.link_url}<span class="inline-flex items-center gap-1 font-mono"><ExternalLink size={12} />{m.link_url}</span>{/if}
										</div>
									</td>
									<td class="px-2 py-2 text-xs whitespace-nowrap text-slate-500">{formatPeriod(m)}</td>
									<td class="px-2 py-2"><Badge label={STATES[m.state].label} tone={STATES[m.state].tone} /></td>
									<td class="w-12 px-4 py-2 text-right">
										<button type="button" onclick={() => openEdit(m)} class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Redaguoti"><Pencil size={16} /></button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
			</section>
		{/each}
	{/if}
</div>

<Modal bind:open={modalOpen} title={editingId ? 'Redaguoti pranešimą' : 'Naujas pranešimas'}>
	<div class="space-y-3 text-sm">
		<label class="block">
			<span class="text-xs font-medium text-slate-600">Parduotuvė</span>
			<select bind:value={form.shop_id} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
				{#each shops as shop (shop.id ?? 'all')}<option value={shop.id}>{shop.name}</option>{/each}
			</select>
		</label>
		{#each formLanguages as code (code)}
			<label class="block">
				<span class="text-xs font-medium text-slate-600">Tekstas {code.toUpperCase()}</span>
				<input
					value={form.texts[code] ?? ''}
					oninput={(e) => (form.texts[code] = e.currentTarget.value)}
					maxlength="255"
					placeholder={code === 'pl' ? 'Darmowa dostawa od 200 zł' : 'Nemokamas pristatymas nuo 50 €'}
					class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
				/>
			</label>
		{/each}
		<label class="block">
			<span class="text-xs font-medium text-slate-600">Nuoroda (nebūtina)</span>
			<input bind:value={form.link_url} placeholder="/katalogas?sort=discounted" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
		</label>
		<div class="grid grid-cols-2 gap-3">
			<label class="block">
				<span class="text-xs font-medium text-slate-600">Rodyti nuo</span>
				<input type="datetime-local" bind:value={form.starts_at} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
			</label>
			<label class="block">
				<span class="text-xs font-medium text-slate-600">Rodyti iki</span>
				<input type="datetime-local" bind:value={form.ends_at} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
			</label>
		</div>
		<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
			<label class="flex items-center gap-2"><input type="checkbox" bind:checked={form.is_active} /> Įjungtas</label>
			<label class="flex items-center gap-2"><input type="checkbox" bind:checked={form.open_new_tab} /> Nuoroda naujame lange</label>
			<label class="flex items-center gap-2">Eilė <input type="number" bind:value={form.sort_order} class="w-16 rounded-lg border border-slate-300 px-2 py-1" /></label>
		</div>
	</div>
	{#snippet footer()}
		{#if editingId}
			<button type="button" onclick={remove} disabled={saving} class="mr-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={16} /> Ištrinti</button>
		{/if}
		<button type="button" onclick={() => (modalOpen = false)} class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Atšaukti</button>
		<button type="button" onclick={save} disabled={saving} class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Išsaugoti</button>
	{/snippet}
</Modal>
