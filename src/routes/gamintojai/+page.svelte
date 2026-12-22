<script lang="ts">
	import { onMount } from 'svelte';
	import { Languages, Pencil, Plus, Trash2 } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		deleteResponsiblePerson,
		fetchManufacturers,
		fetchResponsiblePersons,
		fetchSafetyTexts,
		saveManufacturer,
		saveResponsiblePerson,
		saveSafetyText,
		translateSafetyTexts,
		type GpsrMissing,
		type Manufacturer,
		type ResponsiblePerson,
		type ResponsiblePersonIn,
		type SafetyText
	} from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Tab = 'gamintojai' | 'asmenys' | 'tekstai';

	const MISSING: Record<GpsrMissing, string> = {
		address: 'adresas',
		contact: 'el. paštas / svetainė',
		country: 'šalis',
		responsible_person: 'atsakingas asmuo ES'
	};
	const KINDS: Record<string, string> = { gpsr: 'Saugos informacija', ingredients: 'Sudėtis' };

	let tab = $state<Tab>('gamintojai');
	let loading = $state(true);
	let saving = $state(false);
	let manufacturers = $state<Manufacturer[]>([]);
	let persons = $state<ResponsiblePerson[]>([]);
	let texts = $state<SafetyText[]>([]);
	let onlyMissing = $state(true);
	let query = $state('');

	let mModal = $state(false);
	let mEditing = $state<Manufacturer | null>(null);
	let mForm = $state({ name: '', address: '', country: '', email: '', url: '', person: '' });

	let pModal = $state(false);
	let pEditingId = $state<number | null>(null);
	let pForm = $state<ResponsiblePersonIn>(emptyPerson());

	let tModal = $state(false);
	let tEditing = $state<SafetyText | null>(null);
	let tForm = $state<Record<string, string>>({});

	const shown = $derived(
		manufacturers.filter(
			(m) =>
				(!onlyMissing || m.missing.length) &&
				(!query.trim() ||
					`${m.name} ${m.manufacturer_name}`.toLowerCase().includes(query.trim().toLowerCase()))
		)
	);
	const missingCount = $derived(manufacturers.filter((m) => m.missing.length).length);
	const untranslated = $derived(texts.filter((t) => t.missing_languages.length).length);
	const tLanguages = $derived(
		tEditing
			? [...new Set([...tEditing.translations.map((t) => t.language_code), ...tEditing.missing_languages])].sort()
			: []
	);

	const tabBtn = (active: boolean) =>
		`rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition ${
			active ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
		}`;

	function emptyPerson(): ResponsiblePersonIn {
		return { name: '', address: '', country_code: 'LT', email: '', phone: '', website: '' };
	}

	function fail(error: unknown, fallback: string) {
		pushToast('error', error instanceof Error ? error.message : fallback);
	}

	async function load() {
		try {
			[manufacturers, persons, texts] = await Promise.all([
				fetchManufacturers(),
				fetchResponsiblePersons(),
				fetchSafetyTexts()
			]);
		} catch (error) {
			fail(error, 'Nepavyko įkelti');
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function openManufacturer(m: Manufacturer) {
		mEditing = m;
		mForm = {
			name: m.manufacturer_name,
			address: m.manufacturer_address,
			country: m.manufacturer_country,
			email: m.manufacturer_email,
			url: m.manufacturer_url,
			person: m.responsible_person_id ? String(m.responsible_person_id) : ''
		};
		mModal = true;
	}

	async function submitManufacturer() {
		if (!mEditing) return;
		saving = true;
		try {
			const saved = await saveManufacturer(mEditing.id, {
				manufacturer_name: mForm.name,
				manufacturer_address: mForm.address,
				manufacturer_country: mForm.country,
				manufacturer_email: mForm.email,
				manufacturer_url: mForm.url,
				responsible_person_id: mForm.person ? Number(mForm.person) : null
			});
			manufacturers = manufacturers.map((m) => (m.id === saved.id ? saved : m));
			mModal = false;
			pushToast('success', saved.missing.length ? 'Išsaugota, bet dar trūksta duomenų' : 'Išsaugota');
		} catch (error) {
			fail(error, 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	function openPerson(p: ResponsiblePerson | null) {
		pEditingId = p?.id ?? null;
		pForm = p
			? { name: p.name, address: p.address, country_code: p.country_code, email: p.email, phone: p.phone, website: p.website }
			: emptyPerson();
		pModal = true;
	}

	async function submitPerson() {
		saving = true;
		try {
			const saved = await saveResponsiblePerson(pEditingId, pForm);
			persons = pEditingId ? persons.map((p) => (p.id === saved.id ? saved : p)) : [...persons, saved];
			pModal = false;
			pushToast('success', 'Išsaugota');
			manufacturers = await fetchManufacturers();
		} catch (error) {
			fail(error, 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	async function removePerson() {
		if (pEditingId === null || !confirm('Ištrinti? Gamintojams ir prekėms atsakingas asmuo bus nuimtas.')) return;
		saving = true;
		try {
			await deleteResponsiblePerson(pEditingId);
			persons = persons.filter((p) => p.id !== pEditingId);
			pModal = false;
			manufacturers = await fetchManufacturers();
		} catch (error) {
			fail(error, 'Nepavyko ištrinti');
		} finally {
			saving = false;
		}
	}

	function openText(t: SafetyText) {
		tEditing = t;
		tForm = Object.fromEntries(t.translations.map((tr) => [tr.language_code, tr.text]));
		tModal = true;
	}

	async function submitText() {
		if (!tEditing) return;
		saving = true;
		try {
			const changed = tLanguages
				.filter((code) => (tForm[code] ?? '') !== (tEditing!.translations.find((t) => t.language_code === code)?.text ?? ''))
				.map((code) => ({ language_code: code, text: tForm[code] ?? '' }));
			const saved = await saveSafetyText(tEditing.source_hash, changed);
			texts = texts.map((t) => (t.source_hash === saved.source_hash ? saved : t));
			tModal = false;
			pushToast('success', 'Išsaugota');
		} catch (error) {
			fail(error, 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	async function translateMissing() {
		saving = true;
		try {
			await translateSafetyTexts();
			pushToast('success', 'Vertimas paleistas fone – atnaujinkite po kelių minučių');
		} catch (error) {
			fail(error, 'Nepavyko paleisti');
		} finally {
			saving = false;
		}
	}
</script>

<div class="space-y-4">
	<PageHeader
		title="Gamintojai (GPSR)"
		subtitle="ES reglamentas 2023/988: prekės puslapyje rodomas gamintojas, atsakingas asmuo ES (kai gamintojas ne ES) ir saugos informacija pirkėjo kalba."
	/>

	<div class="flex flex-wrap gap-1">
		<button type="button" class={tabBtn(tab === 'gamintojai')} onclick={() => (tab = 'gamintojai')}>
			Gamintojai {#if missingCount}<span class="ml-1 rounded-full bg-amber-100 px-1.5 text-xs text-amber-800">{missingCount}</span>{/if}
		</button>
		<button type="button" class={tabBtn(tab === 'asmenys')} onclick={() => (tab = 'asmenys')}>Atsakingi asmenys ES</button>
		<button type="button" class={tabBtn(tab === 'tekstai')} onclick={() => (tab = 'tekstai')}>
			Saugos tekstai {#if untranslated}<span class="ml-1 rounded-full bg-amber-100 px-1.5 text-xs text-amber-800">{untranslated}</span>{/if}
		</button>
	</div>

	{#if loading}
		<div class="rounded-xl border border-slate-200 bg-white p-10"><Spinner label="Kraunama…" /></div>
	{:else if tab === 'gamintojai'}
		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white">
			<header class="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
				<input bind:value={query} placeholder="Ieškoti gamintojo…" class="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
				<label class="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" bind:checked={onlyMissing} /> Tik su trūkstamais duomenimis</label>
				<span class="ml-auto text-xs text-slate-500">Rūšiuota pagal aktyvių prekių skaičių</span>
			</header>
			{#if !shown.length}
				<EmptyState title={onlyMissing ? 'Visi gamintojai turi GPSR duomenis' : 'Gamintojų nerasta'} />
			{:else}
				<table class="w-full text-sm">
					<thead class="bg-slate-50 text-left text-xs text-slate-500">
						<tr><th class="px-4 py-2">Gamintojas</th><th class="px-2 py-2 text-right">Prekių</th><th class="px-2 py-2">Šalis</th><th class="px-2 py-2">Atsakingas asmuo ES</th><th class="px-2 py-2">Trūksta</th><th class="w-12"></th></tr>
					</thead>
					<tbody>
						{#each shown as m (m.id)}
							<tr class="border-t border-slate-100 hover:bg-slate-50">
								<td class="px-4 py-2">
									<button type="button" onclick={() => openManufacturer(m)} class="text-left font-medium text-slate-900 hover:text-sky-700">{m.name}</button>
									{#if m.manufacturer_name && m.manufacturer_name !== m.name}<div class="text-xs text-slate-500">{m.manufacturer_name}</div>{/if}
								</td>
								<td class="px-2 py-2 text-right tabular-nums">{m.products_count}</td>
								<td class="px-2 py-2">{m.manufacturer_country || '—'}</td>
								<td class="px-2 py-2 text-slate-700">{m.responsible_person_name || '—'}</td>
								<td class="px-2 py-2">
									{#if m.missing.length}
										<div class="flex flex-wrap gap-1">{#each m.missing as key (key)}<Badge label={MISSING[key]} tone="amber" />{/each}</div>
									{:else}<Badge label="Pilna" tone="emerald" />{/if}
								</td>
								<td class="px-4 py-2 text-right"><button type="button" onclick={() => openManufacturer(m)} class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Redaguoti"><Pencil size={16} /></button></td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>
	{:else if tab === 'asmenys'}
		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white">
			<header class="flex items-center justify-between border-b border-slate-100 px-4 py-3">
				<p class="text-sm text-slate-600">Importuotojas arba įgaliotasis atstovas ES. Vienas asmuo gali būti priskirtas keliems gamintojams.</p>
				<button type="button" onclick={() => openPerson(null)} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"><Plus size={16} /> Naujas</button>
			</header>
			{#if !persons.length}
				<EmptyState title="Atsakingų asmenų nėra" />
			{:else}
				<table class="w-full text-sm">
					<thead class="bg-slate-50 text-left text-xs text-slate-500">
						<tr><th class="px-4 py-2">Pavadinimas</th><th class="px-2 py-2">Adresas</th><th class="px-2 py-2">Kontaktai</th><th class="px-2 py-2 text-right">Gamintojų</th><th class="w-12"></th></tr>
					</thead>
					<tbody>
						{#each persons as p (p.id)}
							<tr class="border-t border-slate-100 hover:bg-slate-50">
								<td class="px-4 py-2 font-medium text-slate-900"><button type="button" onclick={() => openPerson(p)} class="text-left hover:text-sky-700">{p.name}</button></td>
								<td class="px-2 py-2 whitespace-pre-line text-slate-700">{p.address}, {p.country_code}</td>
								<td class="px-2 py-2 text-xs text-slate-600">{[p.email, p.phone, p.website].filter(Boolean).join(' · ')}</td>
								<td class="px-2 py-2 text-right tabular-nums">{p.brands_count}</td>
								<td class="px-4 py-2 text-right"><button type="button" onclick={() => openPerson(p)} class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Redaguoti"><Pencil size={16} /></button></td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>
	{:else}
		<section class="overflow-hidden rounded-xl border border-slate-200 bg-white">
			<header class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
				<p class="text-sm text-slate-600">Tiekėjų tekstai (angliškai). Verčiami automatiškai į parduotuvių kalbas; ranka pataisyto vertimo automatinis vertimas nebekeičia.</p>
				<button type="button" onclick={translateMissing} disabled={saving || !untranslated} class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Languages size={16} /> Versti trūkstamus</button>
			</header>
			{#if !texts.length}
				<EmptyState title="Saugos tekstų nėra" />
			{:else}
				<table class="w-full text-sm">
					<tbody>
						{#each texts as t (t.source_hash)}
							<tr class="border-t border-slate-100 first:border-t-0 hover:bg-slate-50">
								<td class="px-4 py-2">
									<button type="button" onclick={() => openText(t)} class="line-clamp-2 text-left text-slate-900 hover:text-sky-700">{t.text}</button>
									<div class="mt-0.5 text-xs text-slate-500">{KINDS[t.kind] ?? t.kind} · {t.products_count} prek.</div>
								</td>
								<td class="px-2 py-2 whitespace-nowrap">
									<div class="flex flex-wrap gap-1">
										{#each t.translations as tr (tr.language_code)}<Badge label={tr.language_code.toUpperCase() + (tr.is_manual ? ' ✎' : '')} tone="emerald" />{/each}
										{#each t.missing_languages as code (code)}<Badge label={code.toUpperCase()} tone="amber" />{/each}
									</div>
								</td>
								<td class="w-12 px-4 py-2 text-right"><button type="button" onclick={() => openText(t)} class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Redaguoti"><Pencil size={16} /></button></td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>
	{/if}
</div>

<Modal bind:open={mModal} title={mEditing ? `Gamintojas: ${mEditing.name}` : ''}>
	<div class="-mx-5 max-h-[65vh] space-y-3 overflow-y-auto px-5 text-sm">
		<label class="block"><span class="text-xs font-medium text-slate-600">Juridinis pavadinimas (tuščias – {mEditing?.name})</span>
			<input bind:value={mForm.name} maxlength="255" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		<label class="block"><span class="text-xs font-medium text-slate-600">Pašto adresas</span>
			<textarea bind:value={mForm.address} rows="2" placeholder="Gatvė, pašto kodas, miestas" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
		<div class="grid grid-cols-3 gap-3">
			<label class="block"><span class="text-xs font-medium text-slate-600">Šalis (ISO)</span>
				<input bind:value={mForm.country} maxlength="2" placeholder="JP" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 uppercase" /></label>
			<label class="col-span-2 block"><span class="text-xs font-medium text-slate-600">El. paštas</span>
				<input type="email" bind:value={mForm.email} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		</div>
		<label class="block"><span class="text-xs font-medium text-slate-600">Svetainė</span>
			<input bind:value={mForm.url} placeholder="https://" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		<label class="block"><span class="text-xs font-medium text-slate-600">Atsakingas asmuo ES (privalomas, kai gamintojas ne ES)</span>
			<select bind:value={mForm.person} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
				<option value="">—</option>
				{#each persons as p (p.id)}<option value={String(p.id)}>{p.name} ({p.country_code})</option>{/each}
			</select></label>
	</div>
	{#snippet footer()}
		<button type="button" onclick={() => (mModal = false)} class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Atšaukti</button>
		<button type="button" onclick={submitManufacturer} disabled={saving} class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Išsaugoti</button>
	{/snippet}
</Modal>

<Modal bind:open={pModal} title={pEditingId ? 'Atsakingas asmuo ES' : 'Naujas atsakingas asmuo ES'}>
	<div class="-mx-5 max-h-[65vh] space-y-3 overflow-y-auto px-5 text-sm">
		<label class="block"><span class="text-xs font-medium text-slate-600">Pavadinimas</span>
			<input bind:value={pForm.name} maxlength="255" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		<label class="block"><span class="text-xs font-medium text-slate-600">Pašto adresas</span>
			<textarea bind:value={pForm.address} rows="2" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
		<div class="grid grid-cols-3 gap-3">
			<label class="block"><span class="text-xs font-medium text-slate-600">Šalis (ES)</span>
				<input bind:value={pForm.country_code} maxlength="2" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 uppercase" /></label>
			<label class="col-span-2 block"><span class="text-xs font-medium text-slate-600">El. paštas</span>
				<input type="email" bind:value={pForm.email} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<label class="block"><span class="text-xs font-medium text-slate-600">Telefonas</span>
				<input bind:value={pForm.phone} maxlength="50" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
			<label class="block"><span class="text-xs font-medium text-slate-600">Svetainė</span>
				<input bind:value={pForm.website} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
		</div>
	</div>
	{#snippet footer()}
		{#if pEditingId}
			<button type="button" onclick={removePerson} disabled={saving} class="mr-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50"><Trash2 size={16} /> Ištrinti</button>
		{/if}
		<button type="button" onclick={() => (pModal = false)} class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Atšaukti</button>
		<button type="button" onclick={submitPerson} disabled={saving} class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Išsaugoti</button>
	{/snippet}
</Modal>

<Modal bind:open={tModal} title={tEditing ? KINDS[tEditing.kind] ?? 'Saugos tekstas' : ''} subtitle={tEditing ? `${tEditing.products_count} prek.` : ''}>
	{#if tEditing}
		<div class="-mx-5 max-h-[65vh] space-y-3 overflow-y-auto px-5 text-sm">
			<div>
				<span class="text-xs font-medium text-slate-600">Originalas (EN)</span>
				<p class="mt-1 rounded-lg bg-slate-50 px-3 py-2 whitespace-pre-line text-slate-700">{tEditing.text}</p>
			</div>
			{#each tLanguages as code (code)}
				<label class="block"><span class="text-xs font-medium text-slate-600">{code.toUpperCase()} (tuščias – bus rodomas originalas)</span>
					<textarea value={tForm[code] ?? ''} oninput={(e) => (tForm[code] = e.currentTarget.value)} rows="4" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
			{/each}
		</div>
	{/if}
	{#snippet footer()}
		<button type="button" onclick={() => (tModal = false)} class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">Atšaukti</button>
		<button type="button" onclick={submitText} disabled={saving} class="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50">Išsaugoti</button>
	{/snippet}
</Modal>
