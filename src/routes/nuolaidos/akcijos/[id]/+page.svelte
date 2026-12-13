<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page as routePage } from '$app/state';
	import { ArrowLeft, Copy, Plus, Save, Trash2, X } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import VariantSearch from '#lib/components/VariantSearch.svelte';
	import {
		ApiError,
		createPromoRule,
		deletePromoRule,
		fetchCatalogLookups,
		fetchPromoLookups,
		fetchPromoRule,
		updatePromoRule,
		type OpsCatalogLookups,
		type OpsPromoLookups,
		type OpsPromoRule,
		type OpsPromoRulePayload,
		type PromoConditionKind
	} from '#lib/api/client';
	import { CONDITION_KIND_LABELS, PROMO_STATUS_TONE, dateForSave, inputClass, parseWhole, targetSummary, toLocalInput } from '#lib/promotions';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Cond = { kind: PromoConditionKind; target_id: number; label: string };
	type Group = { conditions: Cond[] };

	const KINDS = Object.entries(CONDITION_KIND_LABELS) as [PromoConditionKind, string][];

	const isNew = $derived(routePage.params.id === 'nauja');

	let loading = $state(true);
	let loadError = $state('');
	let saving = $state(false);
	let lookups = $state<OpsPromoLookups | null>(null);
	let catalog = $state<OpsCatalogLookups | null>(null);
	let rule = $state<OpsPromoRule | null>(null);

	let name = $state('');
	let isActive = $state(true);
	let priority = $state('0');
	let kind = $state<'percent' | 'amount'>('percent');
	let percent = $state('');
	let amount = $state('');
	let startAt = $state('');
	let endAt = $state('');
	let shopId = $state('');
	let channelIds = $state<number[]>([]);
	let groupIds = $state<number[]>([]);
	let allProducts = $state(true);
	let groups = $state<Group[]>([]);

	const summary = $derived(
		allProducts
			? 'Visoms prekėms'
			: targetSummary(
					groups.map((g) => ({
						conditions: g.conditions.filter((c) => c.target_id).map((c) => ({ ...c, kind_label: CONDITION_KIND_LABELS[c.kind] }))
					}))
				)
	);

	const newCond = (): Cond => ({ kind: 'category', target_id: 0, label: '' });

	function apply(r: OpsPromoRule, copy = false) {
		name = copy ? `${r.name} (kopija)` : r.name;
		isActive = r.is_active;
		priority = String(r.priority);
		kind = r.amount_off_net_eur != null ? 'amount' : 'percent';
		percent = r.percent_off != null ? String(r.percent_off) : '';
		amount = r.amount_off_net_eur ?? '';
		startAt = copy ? '' : toLocalInput(r.start_at);
		endAt = copy ? '' : toLocalInput(r.end_at);
		shopId = r.shop_id != null ? String(r.shop_id) : '';
		channelIds = [...r.channel_ids];
		groupIds = [...r.customer_group_ids];
		groups = r.groups.map((g) => ({ conditions: g.conditions.map((c) => ({ kind: c.kind, target_id: c.target_id, label: c.label ?? '' })) }));
		allProducts = !groups.length;
		if (!groups.length) groups = [{ conditions: [newCond()] }];
	}

	function reset() {
		rule = null;
		name = '';
		isActive = true;
		priority = '0';
		kind = 'percent';
		percent = '';
		amount = '';
		startAt = '';
		endAt = '';
		shopId = '';
		channelIds = [];
		groupIds = [];
		allProducts = true;
		groups = [{ conditions: [newCond()] }];
	}

	async function load(id: string, copyFrom: string | null) {
		loading = true;
		loadError = '';
		try {
			[lookups, catalog] = await Promise.all([lookups ?? fetchPromoLookups(), catalog ?? fetchCatalogLookups()]);
			if (id === 'nauja') {
				reset();
				if (copyFrom) apply(await fetchPromoRule(copyFrom), true);
			} else {
				rule = await fetchPromoRule(id);
				apply(rule);
			}
		} catch (e) {
			loadError = e instanceof Error ? e.message : 'Nepavyko įkelti';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		const id = routePage.params.id ?? '';
		const copyFrom = routePage.url.searchParams.get('is');
		untrack(() => load(id, copyFrom));
	});

	function options(k: PromoConditionKind): { id: number; label: string }[] {
		if (!catalog) return [];
		const indent = (o: { name: string; depth: number }) => `${'— '.repeat(o.depth || 0)}${o.name}`;
		if (k === 'category') return catalog.categories.map((o) => ({ id: o.id, label: indent(o) }));
		if (k === 'brand') return catalog.brands.map((o) => ({ id: o.id, label: o.name }));
		if (k === 'product_group') return catalog.groups.map((o) => ({ id: o.id, label: o.name }));
		if (k === 'feature_value')
			return catalog.features.flatMap((f) => f.values.map((v) => ({ id: v.id, label: `${f.name}: ${v.value}` })));
		return [];
	}

	function setKind(c: Cond, k: PromoConditionKind) {
		c.kind = k;
		c.target_id = 0;
		c.label = '';
	}

	function setTarget(c: Cond, id: number) {
		c.target_id = id;
		c.label = (options(c.kind).find((o) => o.id === id)?.label ?? '').replace(/^(— )+/, '');
	}

	function toggleId(list: number[], id: number, on: boolean): number[] {
		return on ? [...list, id] : list.filter((x) => x !== id);
	}

	function payload(): OpsPromoRulePayload {
		const intOrNull = (v: string) => parseWhole(v) ?? null;
		return {
			name: name.trim(),
			is_active: isActive,
			priority: intOrNull(priority) ?? 0,
			percent_off: kind === 'percent' ? intOrNull(percent) : null,
			amount_off_net_eur: kind === 'amount' ? String(amount).trim().replace(',', '.') || null : null,
			start_at: dateForSave(startAt, rule?.start_at) ?? null,
			end_at: dateForSave(endAt, rule?.end_at) ?? null,
			shop_id: shopId ? Number(shopId) : null,
			channel_ids: channelIds,
			customer_group_ids: groupIds,
			groups: allProducts
				? []
				: groups
						.map((g) => ({ conditions: g.conditions.filter((c) => c.target_id).map((c) => ({ kind: c.kind, target_id: c.target_id })) }))
						.filter((g) => g.conditions.length)
		};
	}

	async function save() {
		if (!name.trim()) return pushToast('error', 'Įveskite akcijos pavadinimą.');
		if (kind === 'percent' && !String(percent).trim()) return pushToast('error', 'Įveskite nuolaidos procentą.');
		if (kind === 'percent' && parseWhole(percent) === undefined) return pushToast('error', 'Procentas turi būti sveikasis skaičius.');
		if (parseWhole(priority) === undefined) return pushToast('error', 'Prioritetas turi būti sveikasis skaičius.');
		if (dateForSave(startAt, rule?.start_at) === undefined || dateForSave(endAt, rule?.end_at) === undefined)
			return pushToast('error', 'Tokio laiko nėra (laikrodžio persukimas). Pasirinkite kitą valandą.');
		if (kind === 'amount' && !String(amount).trim()) return pushToast('error', 'Įveskite nuolaidos sumą.');
		if (!allProducts) {
			if (groups.some((g) => g.conditions.some((c) => !c.target_id)))
				return pushToast('error', 'Kiekvienai sąlygai pasirinkite reikšmę arba ją pašalinkite.');
			if (!groups.some((g) => g.conditions.length)) return pushToast('error', 'Pridėkite bent vieną sąlygą arba pasirinkite „Visoms prekėms“.');
		}
		saving = true;
		try {
			const saved = rule ? await updatePromoRule(rule.id, payload()) : await createPromoRule(payload());
			rule = saved;
			apply(saved);
			pushToast('success', `Akcija „${saved.name}“ išsaugota`);
			if (isNew) goto(`/nuolaidos/akcijos/${saved.id}`, { replaceState: true });
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko išsaugoti.');
		} finally {
			saving = false;
		}
	}

	async function toggleActive() {
		if (!rule) return;
		saving = true;
		try {
			rule = await updatePromoRule(rule.id, { is_active: !rule.is_active });
			isActive = rule.is_active;
			pushToast('success', rule.is_active ? 'Akcija įjungta' : 'Akcija išjungta');
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko pakeisti.');
		} finally {
			saving = false;
		}
	}

	async function remove() {
		if (!rule || !confirm(`Ištrinti akciją „${rule.name}“?`)) return;
		try {
			await deletePromoRule(rule.id);
			pushToast('success', 'Akcija ištrinta');
			goto('/nuolaidos/akcijos');
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko ištrinti.');
		}
	}

	const labelClass = 'mb-1 block text-sm font-medium text-slate-700';
	const hintClass = 'mt-1 text-xs text-slate-400';
	const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
</script>

<a href="/nuolaidos/akcijos" class="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft size={15} /> Akcijos</a>

{#if loading}
	<Spinner label="Kraunama…" />
{:else if loadError || !lookups || !catalog}
	<div class="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{loadError || 'Nepavyko įkelti'}</div>
{:else}
	<PageHeader title={rule ? rule.name : 'Nauja akcija'} subtitle={summary}>
		{#snippet actions()}
			{#if rule}
				<Badge label={rule.status_label} tone={PROMO_STATUS_TONE[rule.status]} />
				<button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={saving} onclick={() => void toggleActive()}>
					{rule.is_active ? 'Išjungti' : 'Įjungti'}
				</button>
				<a href="/nuolaidos/akcijos/nauja?is={rule.id}" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><Copy size={15} /> Kopijuoti</a>
				<button type="button" class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50" onclick={() => void remove()}><Trash2 size={15} /> Ištrinti</button>
			{/if}
			<button type="button" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50" disabled={saving} onclick={() => void save()}>
				<Save size={15} /> {saving ? 'Saugoma…' : 'Išsaugoti'}
			</button>
		{/snippet}
	</PageHeader>

	<div class="mt-5 grid gap-5 lg:grid-cols-2">
		<section class={cardClass}>
			<h2 class="mb-4 text-base font-semibold text-slate-900">Nuolaida</h2>
			<label class={labelClass} for="r-name">Pavadinimas</label>
			<input id="r-name" class={inputClass} bind:value={name} maxlength="150" placeholder="Pvz. Shimano ritės −15 %" />

			<div class="mt-4 flex flex-wrap gap-2">
				{#each [['percent', 'Procentais'], ['amount', 'Suma']] as [value, label] (value)}
					<label class={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${kind === value ? 'border-sky-500 bg-sky-50 font-semibold text-sky-700' : 'border-slate-300 text-slate-600'}`}>
						<input type="radio" class="sr-only" name="r-kind" {value} bind:group={kind} />{label}
					</label>
				{/each}
			</div>
			{#if kind === 'percent'}
				<div class="mt-3 flex items-center gap-2">
					<input class={`${inputClass} w-28`} type="number" min="1" max="100" bind:value={percent} aria-label="Procentas" />
					<span class="text-sm text-slate-500">% nuo prekės kainos</span>
				</div>
			{:else}
				<div class="mt-3 flex items-center gap-2">
					<input class={`${inputClass} w-32`} inputmode="decimal" bind:value={amount} aria-label="Suma" placeholder="5.00" />
					<span class="text-sm text-slate-500">€ be PVM nuo vieneto kainos</span>
				</div>
			{/if}
			<p class={hintClass}>Dovanų kortelėms akcijos netaikomos.</p>

			<div class="mt-4 grid gap-3 sm:grid-cols-2">
				<div>
					<label class={labelClass} for="r-start">Galioja nuo</label>
					<input id="r-start" type="datetime-local" class={inputClass} bind:value={startAt} />
				</div>
				<div>
					<label class={labelClass} for="r-end">Galioja iki</label>
					<input id="r-end" type="datetime-local" class={inputClass} bind:value={endAt} />
				</div>
			</div>
			<p class={hintClass}>Tuščia – be apribojimo.</p>
		</section>

		<section class={cardClass}>
			<h2 class="mb-4 text-base font-semibold text-slate-900">Kam taikoma</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				<div>
					<label class={labelClass} for="r-shop">Parduotuvė</label>
					<select id="r-shop" class={inputClass} bind:value={shopId}>
						<option value="">Visos</option>
						{#each lookups.shops as s (s.id)}<option value={String(s.id)}>{s.name}</option>{/each}
					</select>
				</div>
				<div>
					<label class={labelClass} for="r-prio">Prioritetas</label>
					<input id="r-prio" type="number" class={inputClass} bind:value={priority} />
				</div>
			</div>
			<p class={hintClass}>Jei prekei tinka kelios akcijos, taikoma ta, kurios prioritetas didesnis.</p>

			{#if lookups.customer_groups.length}
				<fieldset class="mt-4">
					<legend class={labelClass}>Klientų grupės</legend>
					<div class="flex flex-wrap gap-x-4 gap-y-1.5">
						{#each lookups.customer_groups as g (g.id)}
							<label class="flex items-center gap-2 text-sm text-slate-700">
								<input type="checkbox" class="rounded border-slate-300" checked={groupIds.includes(g.id)} onchange={(e) => (groupIds = toggleId(groupIds, g.id, e.currentTarget.checked))} />
								{g.name}
							</label>
						{/each}
					</div>
					<p class={hintClass}>Nepasirinkus – visiems klientams.</p>
				</fieldset>
			{/if}

			{#if lookups.channels.length > 1}
				<fieldset class="mt-4">
					<legend class={labelClass}>Pardavimo kanalai</legend>
					<div class="flex flex-wrap gap-x-4 gap-y-1.5">
						{#each lookups.channels as ch (ch.id)}
							<label class="flex items-center gap-2 text-sm text-slate-700">
								<input type="checkbox" class="rounded border-slate-300" checked={channelIds.includes(ch.id)} onchange={(e) => (channelIds = toggleId(channelIds, ch.id, e.currentTarget.checked))} />
								{ch.name}
							</label>
						{/each}
					</div>
					<p class={hintClass}>Nepasirinkus – visuose kanaluose.</p>
				</fieldset>
			{/if}
		</section>
	</div>

	<section class={`${cardClass} mt-5`}>
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 class="text-base font-semibold text-slate-900">Prekės</h2>
			<div class="flex gap-2">
				{#each [[true, 'Visoms prekėms'], [false, 'Pasirinktoms prekėms']] as [value, label] (label)}
					<label class={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${allProducts === value ? 'border-sky-500 bg-sky-50 font-semibold text-sky-700' : 'border-slate-300 text-slate-600'}`}>
						<input type="radio" class="sr-only" name="r-scope" {value} bind:group={allProducts} />{label}
					</label>
				{/each}
			</div>
		</div>

		{#if !allProducts}
			<p class="mt-2 text-sm text-slate-500">Rinkinyje visos sąlygos turi tikti kartu (IR). Užtenka, kad tiktų bet kuris rinkinys (ARBA). Kategorija apima ir jos subkategorijas.</p>
			<div class="mt-4 space-y-3">
				{#each groups as g, gi (gi)}
					{#if gi > 0}<div class="text-center text-xs font-semibold tracking-wider text-amber-600">ARBA</div>{/if}
					<div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
						<div class="mb-3 flex items-center justify-between">
							<span class="text-sm font-semibold text-slate-700">Rinkinys {gi + 1}</span>
							{#if groups.length > 1}
								<button type="button" class="text-xs text-rose-600 hover:underline" onclick={() => (groups = groups.filter((_, i) => i !== gi))}>Pašalinti rinkinį</button>
							{/if}
						</div>
						<div class="space-y-2">
							{#each g.conditions as c, ci (ci)}
								{#if ci > 0}<div class="pl-1 text-xs font-semibold text-sky-600">IR</div>{/if}
								<div class="flex flex-wrap items-start gap-2">
									<select class={`${inputClass} w-44`} value={c.kind} onchange={(e) => setKind(c, e.currentTarget.value as PromoConditionKind)} aria-label="Sąlygos tipas">
										{#each KINDS as [k, label] (k)}<option value={k}>{label}</option>{/each}
									</select>
									<div class="min-w-64 flex-1">
										{#if c.kind === 'product' || c.kind === 'variant'}
											{#if c.target_id}
												<div class="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700">
													<span class="flex-1">{c.label}</span>
													<button type="button" class="text-xs text-sky-700 hover:underline" onclick={() => { c.target_id = 0; c.label = ''; }}>Keisti</button>
												</div>
											{:else}
												<VariantSearch
													placeholder={c.kind === 'product' ? 'Ieškoti prekės (SKU, pavadinimas)' : 'Ieškoti varianto (SKU, EAN)'}
													onselect={(v) => {
														if (c.kind === 'product') {
															c.target_id = v.product_id ?? 0;
															c.label = v.product_name;
														} else {
															c.target_id = v.variant_id;
															c.label = `${v.sku} · ${v.product_name}`;
														}
													}}
												/>
											{/if}
										{:else}
											<select class={inputClass} value={c.target_id || ''} onchange={(e) => setTarget(c, Number(e.currentTarget.value))} aria-label="Reikšmė">
												<option value="">— pasirinkite —</option>
												{#each options(c.kind) as o (o.id)}<option value={o.id}>{o.label}</option>{/each}
											</select>
										{/if}
									</div>
									<button type="button" class="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-rose-600" title="Pašalinti sąlygą" onclick={() => (g.conditions = g.conditions.filter((_, i) => i !== ci))}><X size={16} /></button>
								</div>
							{/each}
						</div>
						<button type="button" class="mt-3 inline-flex items-center gap-1 text-sm text-sky-700 hover:underline" onclick={() => g.conditions.push(newCond())}><Plus size={14} /> Pridėti sąlygą (IR)</button>
					</div>
				{/each}
				<button type="button" class="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50" onclick={() => groups.push({ conditions: [newCond()] })}><Plus size={14} /> Pridėti kitą rinkinį (ARBA)</button>
			</div>
		{/if}
		<p class="mt-4 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800"><span class="font-semibold">Taikoma:</span> {summary}</p>
	</section>
{/if}
