<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { ArrowLeft, Copy, Plus, Trash2, Upload } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		copyRentalFromProduct,
		createRentalUnit,
		deleteRentalImage,
		deleteRentalUnit,
		fetchCatalogProducts,
		fetchRentalItem,
		saveRentalImage,
		saveRentalItem,
		saveRentalPrices,
		saveRentalUnit,
		uploadRentalImage,
		type OpsCatalogProduct,
		type RentalItem,
		type RentalItemIn,
		type RentalPrice,
		type RentalUnitIn
	} from '#lib/api/client';
	import { errorText, UNIT_STATUS } from '#lib/rentals';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const id = Number(page.params.id);

	let loading = $state(true);
	let busy = $state('');
	let item = $state<RentalItem | null>(null);
	let form = $state<RentalItemIn | null>(null);
	let prices = $state<RentalPrice[]>([]);
	let extraDay = $state('');
	let units = $state<(RentalUnitIn & { id: number | null })[]>([]);

	let productQuery = $state('');
	let productResults = $state<OpsCatalogProduct[]>([]);
	let copyText = $state(true);
	let copyImages = $state(true);
	let searchTimer: ReturnType<typeof setTimeout> | undefined;

	type Section = 'form' | 'prices' | 'units';

	// Atnaujina tik nurodytas sekcijas – kitų sekcijų neišsaugoti pakeitimai lieka.
	function apply(it: RentalItem, sections: Section[] = ['form', 'prices', 'units']) {
		const images = item ? item.images : it.images;
		item = { ...it, images };
		if (sections.includes('form')) applyForm(it);
		if (sections.includes('prices')) {
			prices = it.prices.length ? it.prices.map((p) => ({ ...p })) : [{ days: 1, price_gross: '' }];
			extraDay = it.extra_day_gross ?? '';
		}
		if (sections.includes('units')) {
			units = it.units.map((u) => ({ id: u.id, label: u.label, serial_number: u.serial_number, status: u.status, notes: u.notes }));
		}
	}

	function applyForm(it: RentalItem) {
		form = {
			name: it.name,
			slug: it.slug,
			short_description: it.short_description,
			description: it.description,
			specs: it.specs.map((s) => ({ ...s })),
			deposit_gross: it.deposit_gross,
			min_days: it.min_days,
			max_days: it.max_days,
			buffer_minutes: it.buffer_minutes,
			is_active: it.is_active,
			sort_order: it.sort_order,
			seo_title: it.seo_title,
			seo_description: it.seo_description,
			source_product_id: it.source_product?.id ?? null
		};
	}

	onMount(async () => {
		try {
			apply(await fetchRentalItem(id));
		} catch (error) {
			pushToast('error', errorText(error, 'Nepavyko įkelti'));
		} finally {
			loading = false;
		}
	});

	async function run(key: string, fn: () => Promise<void>, ok = 'Išsaugota') {
		busy = key;
		try {
			await fn();
			if (ok) pushToast('success', ok);
		} catch (error) {
			pushToast('error', errorText(error));
		} finally {
			busy = '';
		}
	}

	const saveMain = () =>
		run('main', async () => {
			if (form) apply(await saveRentalItem(id, form), ['form']);
		});
	const savePrices = () =>
		run('prices', async () => apply(await saveRentalPrices(id, prices.filter((p) => p.price_gross !== ''), extraDay.trim() || null), ['prices']));

	function searchProducts() {
		clearTimeout(searchTimer);
		const q = productQuery.trim();
		if (q.length < 2) {
			productResults = [];
			return;
		}
		searchTimer = setTimeout(async () => {
			try {
				productResults = (await fetchCatalogProducts({ q, page_size: 8 })).results;
			} catch {
				productResults = [];
			}
		}, 250);
	}

	function copyFrom(p: OpsCatalogProduct) {
		if (copyText && !confirm(`Aprašymas, savybės ir SEO bus perrašyti duomenimis iš „${p.name}“. Tęsti?`)) return;
		run('copy', async () => {
			const res = await copyRentalFromProduct(id, p.id, copyText, copyImages);
			apply(res, copyText ? ['form'] : []);
			if (copyImages && item) item.images = res.images;
			if (form) form.source_product_id = res.source_product?.id ?? null;
			productResults = [];
			productQuery = '';
			pushToast('success', `Nukopijuota${res.copied_images ? `, nuotraukų: ${res.copied_images}` : ''}`);
		}, '');
	}

	async function upload(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		input.value = '';
		await run('upload', async () => {
			for (const f of files) {
				const img = await uploadRentalImage(id, f, form?.name ?? '');
				if (item) item.images = [...item.images, img];
			}
		}, files.length > 1 ? `Įkelta nuotraukų: ${files.length}` : 'Nuotrauka įkelta');
	}

	const saveImage = (imgId: number, alt: string, order: number) => run(`img${imgId}`, async () => void (await saveRentalImage(imgId, alt, order)));
	const removeImage = (imgId: number) =>
		confirm('Ištrinti nuotrauką?') && run(`img${imgId}`, async () => {
			await deleteRentalImage(imgId);
			if (item) item.images = item.images.filter((i) => i.id !== imgId);
		}, 'Ištrinta');

	function saveUnit(i: number) {
		const u = units[i];
		run(`unit${i}`, async () => {
			const { id: unitId, ...payload } = u;
			const saved = unitId ? await saveRentalUnit(unitId, payload) : await createRentalUnit(id, payload);
			units[i] = { id: saved.id, label: saved.label, serial_number: saved.serial_number, status: saved.status, notes: saved.notes };
			if (saved.future_bookings) pushToast('info', `Vienetas turi ${saved.future_bookings} būsimų rezervacijų – perkelkite jas.`);
		});
	}

	function removeUnit(i: number) {
		const u = units[i];
		if (!u.id) {
			units = units.filter((_, j) => j !== i);
			return;
		}
		if (!confirm(`Ištrinti vienetą ${u.label}?`)) return;
		run(`unit${i}`, async () => {
			await deleteRentalUnit(u.id as number);
			units = units.filter((_, j) => j !== i);
		}, 'Ištrinta');
	}

	const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';
	const label = 'text-xs font-medium text-slate-600';
	const btn = 'rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50';
</script>

<div class="space-y-4">
	<a href="/nuoma/daiktai" class="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> Nuomos daiktai</a>
	{#if loading || !item || !form}
		<div class="rounded-xl border border-slate-200 bg-white p-10"><Spinner label="Kraunama…" /></div>
	{:else}
		<PageHeader title={item.name} subtitle={`/nuoma/${item.slug}`}>
			{#snippet actions()}<Badge label={item?.is_active ? 'Rodomas parduotuvėje' : 'Paslėptas'} tone={item?.is_active ? 'emerald' : 'slate'} />{/snippet}
		</PageHeader>

		<section class="rounded-xl border border-slate-200 bg-white p-5 text-sm">
			<h2 class="mb-1 font-semibold text-slate-900">Kopijuoti iš prekės</h2>
			<p class="mb-3 text-xs text-slate-500">
				Vienkartinis kopijavimas. Vėliau pardavimo prekę pakeitus ar išjungus, nuomos daiktas nesikeičia.
				{#if item.source_product}Paskutinį kartą kopijuota iš <a class="text-sky-700 hover:underline" href={`/prekes/${item.source_product.id}`}>{item.source_product.name}</a>{#if !item.source_product.is_active} (prekė išjungta){/if}.{/if}
			</p>
			<div class="flex flex-wrap items-center gap-4">
				<input bind:value={productQuery} oninput={searchProducts} placeholder="Ieškoti prekės pagal pavadinimą ar kodą…" class="min-w-64 flex-1 rounded-lg border border-slate-300 px-3 py-2" />
				<label class="flex items-center gap-2"><input type="checkbox" bind:checked={copyText} /> Aprašymas, savybės, SEO</label>
				<label class="flex items-center gap-2"><input type="checkbox" bind:checked={copyImages} /> Nuotraukos</label>
			</div>
			{#if productResults.length}
				<ul class="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
					{#each productResults as p (p.id)}
						<li class="flex items-center gap-3 px-3 py-2">
							{#if p.thumbnail_url}<img src={p.thumbnail_url} alt="" class="h-9 w-9 rounded object-cover" />{/if}
							<div class="flex-1"><div class="font-medium">{p.name}</div><div class="font-mono text-xs text-slate-400">{p.sku}</div></div>
							<button type="button" disabled={busy === 'copy' || (!copyText && !copyImages)} onclick={() => copyFrom(p)} class="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"><Copy size={14} /> Kopijuoti</button>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
			<h2 class="font-semibold text-slate-900">Aprašymas</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="block"><span class={label}>Pavadinimas</span><input bind:value={form.name} class={input} /></label>
				<label class="block"><span class={label}>Adresas (slug)</span><input bind:value={form.slug} class="{input} font-mono text-xs" /></label>
			</div>
			<label class="block"><span class={label}>Trumpas aprašymas (sąraše)</span><textarea bind:value={form.short_description} rows="2" class={input}></textarea></label>
			<label class="block"><span class={label}>Aprašymas (HTML)</span><textarea bind:value={form.description} rows="10" class="{input} font-mono text-xs"></textarea></label>
			<div>
				<span class={label}>Savybės</span>
				{#each form.specs as spec, i (i)}
					<div class="mt-1 flex gap-2">
						<input bind:value={spec.name} placeholder="Savybė" class="w-1/3 rounded-lg border border-slate-300 px-3 py-1.5" />
						<input bind:value={spec.value} placeholder="Reikšmė" class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5" />
						<button type="button" onclick={() => form && (form.specs = form.specs.filter((_, j) => j !== i))} class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Pašalinti"><Trash2 size={16} /></button>
					</div>
				{/each}
				<button type="button" onclick={() => form && (form.specs = [...form.specs, { name: '', value: '' }])} class="mt-2 inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"><Plus size={14} /> Pridėti savybę</button>
			</div>
			<div class="grid gap-3 sm:grid-cols-4">
				<label class="block"><span class={label}>Užstatas, € (privalomas)</span><input bind:value={form.deposit_gross} inputmode="decimal" class={input} /></label>
				<label class="block"><span class={label}>Min. parų</span><input type="number" min="1" bind:value={form.min_days} class={input} /></label>
				<label class="block"><span class={label}>Maks. parų</span><input type="number" min="1" bind:value={form.max_days} class={input} /></label>
				<label class="block"><span class={label}>Pertrauka po grąžinimo, min.</span><input type="number" min="0" bind:value={form.buffer_minutes} class={input} /></label>
			</div>
			<div class="grid gap-3 sm:grid-cols-2">
				<label class="block"><span class={label}>SEO pavadinimas</span><input bind:value={form.seo_title} maxlength="255" class={input} /></label>
				<label class="block"><span class={label}>SEO aprašymas</span><input bind:value={form.seo_description} maxlength="320" class={input} /></label>
			</div>
			<div class="flex flex-wrap items-center gap-4">
				<label class="flex items-center gap-2 font-medium"><input type="checkbox" bind:checked={form.is_active} /> Rodyti parduotuvėje</label>
				<label class="flex items-center gap-2">Eilė <input type="number" bind:value={form.sort_order} class="w-16 rounded-lg border border-slate-300 px-2 py-1" /></label>
				<button type="button" onclick={saveMain} disabled={busy === 'main'} class="ml-auto {btn}">Išsaugoti</button>
			</div>
		</section>

		<section class="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
			<div>
				<h2 class="font-semibold text-slate-900">Kainos</h2>
				<p class="text-xs text-slate-500">Para – 24 val. nuo atsiėmimo. Vienos paros kaina privaloma: tai mažiausia suma, mokama internetu. Ilgesnei nei lentelėje nuomai pridedama papildomos paros kaina.</p>
			</div>
			{#each prices as p, i (i)}
				<div class="flex items-center gap-2">
					<input type="number" min="1" bind:value={p.days} class="w-20 rounded-lg border border-slate-300 px-3 py-1.5" />
					<span class="text-slate-500">par. –</span>
					<input bind:value={p.price_gross} inputmode="decimal" placeholder="0,00" class="w-28 rounded-lg border border-slate-300 px-3 py-1.5" />
					<span class="text-slate-500">€</span>
					<button type="button" onclick={() => (prices = prices.filter((_, j) => j !== i))} class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Pašalinti"><Trash2 size={16} /></button>
				</div>
			{/each}
			<button type="button" onclick={() => (prices = [...prices, { days: (prices.at(-1)?.days ?? 0) + 1, price_gross: '' }])} class="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"><Plus size={14} /> Pridėti eilutę</button>
			<div class="flex flex-wrap items-end gap-3">
				<label class="block"><span class={label}>Papildoma para, €</span><input bind:value={extraDay} inputmode="decimal" placeholder="nėra" class="mt-1 w-32 rounded-lg border border-slate-300 px-3 py-1.5" /></label>
				<button type="button" onclick={savePrices} disabled={busy === 'prices'} class="ml-auto {btn}">Išsaugoti kainas</button>
			</div>
		</section>

		<section class="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
			<div class="flex items-center justify-between">
				<h2 class="font-semibold text-slate-900">Nuotraukos</h2>
				<label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50">
					<Upload size={14} /> {busy === 'upload' ? 'Įkeliama…' : 'Įkelti'}
					<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple class="hidden" onchange={upload} />
				</label>
			</div>
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				{#each item.images as img (img.id)}
					<div class="space-y-1.5 rounded-lg border border-slate-200 p-2">
						<img src={img.url} alt={img.alt_text} class="aspect-square w-full rounded object-cover" />
						<input bind:value={img.alt_text} placeholder="Alt tekstas" class="w-full rounded border border-slate-300 px-2 py-1 text-xs" />
						<div class="flex items-center gap-1">
							<input type="number" bind:value={img.sort_order} class="w-14 rounded border border-slate-300 px-2 py-1 text-xs" aria-label="Eilė" />
							<button type="button" onclick={() => saveImage(img.id, img.alt_text, img.sort_order)} disabled={busy === `img${img.id}`} class="flex-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">Išsaugoti</button>
							<button type="button" onclick={() => removeImage(img.id)} class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Ištrinti"><Trash2 size={14} /></button>
						</div>
					</div>
				{:else}
					<p class="col-span-full text-slate-500">Nuotraukų nėra.</p>
				{/each}
			</div>
		</section>

		<section class="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
			<div>
				<h2 class="font-semibold text-slate-900">Vienetai</h2>
				<p class="text-xs text-slate-500">Kiekvienas fizinis daiktas – atskiras vienetas. Remontuojamas ar nurašytas vienetas nerezervuojamas.</p>
			</div>
			{#each units as u, i (i)}
				<div class="flex flex-wrap items-center gap-2">
					<input bind:value={u.label} placeholder="#1" class="w-24 rounded-lg border border-slate-300 px-3 py-1.5" />
					<input bind:value={u.serial_number} placeholder="Serijos nr." class="w-40 rounded-lg border border-slate-300 px-3 py-1.5" />
					<select bind:value={u.status} class="rounded-lg border border-slate-300 px-3 py-1.5">
						{#each Object.entries(UNIT_STATUS) as [code, def] (code)}<option value={code}>{def.label}</option>{/each}
					</select>
					<input bind:value={u.notes} placeholder="Pastabos" class="min-w-40 flex-1 rounded-lg border border-slate-300 px-3 py-1.5" />
					<button type="button" onclick={() => saveUnit(i)} disabled={busy === `unit${i}` || !u.label.trim()} class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50">{u.id ? 'Išsaugoti' : 'Pridėti'}</button>
					<button type="button" onclick={() => removeUnit(i)} class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Ištrinti"><Trash2 size={16} /></button>
				</div>
			{/each}
			<button type="button" onclick={() => (units = [...units, { id: null, label: `#${units.length + 1}`, serial_number: '', status: 'active', notes: '' }])} class="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"><Plus size={14} /> Pridėti vienetą</button>
		</section>
	{/if}
</div>
