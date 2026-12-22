<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page as routePage } from '$app/state';
	import { ArrowLeft, Save } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import ImageSlot from '#lib/components/cms/ImageSlot.svelte';
	import LanguageTabs from '#lib/components/cms/LanguageTabs.svelte';
	import { slugify } from '#lib/components/cms/legacy';
	import {
		fetchCategories,
		fetchCategory,
		fetchCmsLookups,
		saveCategory,
		uploadCategoryImage,
		type CategoryDetail,
		type CategoryImageKind,
		type CategoryIn,
		type CategoryRow,
		type CategoryTranslation,
		type CmsLookups
	} from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Form = Omit<CategoryIn, 'translations' | 'remove_images'>;
	const TEXT_FIELDS = ['name', 'description', 'seo_title', 'seo_description', 'seo_keywords'] as const;
	const IMAGES: { kind: CategoryImageKind; label: string; hint: string }[] = [
		{ kind: 'hero', label: 'Hero paveikslas', hint: 'Kategorijos puslapio viršuje' },
		{ kind: 'card', label: 'Kortelės paveikslas', hint: 'Kategorijų plytelėse' },
		{ kind: 'menu_icon', label: 'Meniu ikona', hint: 'Mega meniu' }
	];

	const isNew = $derived(routePage.params.id === 'nauja');

	let loading = $state(true);
	let loadError = $state('');
	let saving = $state(false);
	let lookups = $state<CmsLookups | null>(null);
	let all = $state<CategoryRow[]>([]);
	let lang = $state('lt');
	let categoryId = $state<number | null>(null);
	let slugTouched = $state(false);
	let productCount = $state(0);
	let form = $state<Form>(empty());
	let files = $state<Record<CategoryImageKind, string>>({ hero: '', card: '', menu_icon: '' });
	let removed = $state<Record<CategoryImageKind, boolean>>({ hero: false, card: false, menu_icon: false });
	let translations = $state<Record<string, CategoryTranslation>>({});

	const defaultLang = $derived(lookups?.default_language ?? 'lt');
	const isDefault = $derived(lang === defaultLang);
	const filled = $derived([
		...(form.name.trim() ? [defaultLang] : []),
		...Object.values(translations).filter((t) => t.name.trim()).map((t) => t.language_code)
	]);
	// Tėvu negali būti pati kategorija ar jos poskyriai.
	const parentOptions = $derived.by(() => {
		if (!categoryId) return all;
		const blocked = new Set<number>([categoryId]);
		for (const row of all) if (row.parent_id && blocked.has(row.parent_id)) blocked.add(row.id);
		return all.filter((row) => !blocked.has(row.id));
	});

	function empty(): Form {
		return {
			name: '', slug: '', parent_id: null, description: '', is_active: true, list_template: 'grid', locker_excluded: false,
			seo_title: '', seo_description: '', seo_keywords: '',
			hero_image_url: '', hero_image_alt: '', card_image_url: '', card_image_alt: '', menu_icon_url: '', menu_icon_alt: ''
		};
	}

	function ensure(c: string) {
		if (!translations[c]) {
			translations[c] = { language_code: c, name: '', slug: '', description: '', seo_title: '', seo_description: '', seo_keywords: '' };
		}
		return translations[c];
	}

	function apply(c: CategoryDetail) {
		categoryId = c.id;
		slugTouched = true;
		productCount = c.product_count;
		const { id, level, hero_image, card_image, menu_icon, product_count, translations: tr, ...rest } = c;
		form = rest;
		files = { hero: hero_image, card: card_image, menu_icon };
		removed = { hero: false, card: false, menu_icon: false };
		translations = Object.fromEntries(tr.map((t) => [t.language_code, { ...t }]));
	}

	function reset() {
		categoryId = null;
		slugTouched = false;
		productCount = 0;
		form = empty();
		files = { hero: '', card: '', menu_icon: '' };
		removed = { hero: false, card: false, menu_icon: false };
		translations = {};
	}

	async function load(id: string) {
		loading = true;
		loadError = '';
		try {
			[lookups, all] = await Promise.all([fetchCmsLookups(), fetchCategories()]);
			lang = lookups.default_language;
			if (id === 'nauja') reset();
			else if (Number(id) !== categoryId) apply(await fetchCategory(id));
		} catch (error) {
			reset();
			loadError = error instanceof Error ? error.message : 'Nepavyko įkelti';
			pushToast('error', loadError);
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		const id = routePage.params.id ?? '';
		untrack(() => load(id));
	});

	function value(field: (typeof TEXT_FIELDS)[number]): string {
		return isDefault ? form[field] : (translations[lang]?.[field] ?? '');
	}

	function setValue(field: (typeof TEXT_FIELDS)[number], v: string) {
		if (!isDefault) {
			ensure(lang)[field] = v;
			return;
		}
		form[field] = v;
		if (field === 'name' && !slugTouched) form.slug = slugify(v);
	}

	async function save() {
		saving = true;
		try {
			const saved = await saveCategory(categoryId, {
				...form,
				remove_images: IMAGES.filter((i) => removed[i.kind]).map((i) => i.kind),
				translations: Object.values(translations).filter((t) => t.language_code !== defaultLang)
			});
			apply(saved);
			all = await fetchCategories();
			pushToast('success', 'Išsaugota');
			if (isNew) goto(`/kategorijos/${saved.id}`, { replaceState: true });
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	async function upload(kind: CategoryImageKind, file: File) {
		if (!categoryId) return pushToast('info', 'Pirma išsaugokite kategoriją');
		try {
			const saved = await uploadCategoryImage(categoryId, kind, file);
			files[kind] = kind === 'hero' ? saved.hero_image : kind === 'card' ? saved.card_image : saved.menu_icon;
			removed[kind] = false;
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko įkelti');
		}
	}
</script>

{#if loading}
	<div class="p-10"><Spinner label="Kraunama…" /></div>
{:else if loadError || !lookups}
	<div class="space-y-3 p-10 text-sm text-rose-700">
		<p>{loadError || 'Nepavyko įkelti'}</p>
		<a href="/kategorijos" class="text-sky-700 hover:underline">← Į kategorijų sąrašą</a>
	</div>
{:else}
	<div class="space-y-4">
		<PageHeader title={isNew ? 'Nauja kategorija' : form.name || 'Kategorija'} subtitle={isNew ? '' : `Prekių (tiesiogiai): ${productCount}`}>
			{#snippet actions()}
				<a href="/kategorijos" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><ArrowLeft size={16} /> Atgal</a>
				<button type="button" onclick={save} disabled={saving} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"><Save size={16} /> Išsaugoti</button>
			{/snippet}
		</PageHeader>

		<div class="grid gap-4 lg:grid-cols-[1fr_320px]">
			<div class="space-y-4">
				<LanguageTabs languages={lookups.languages} bind:current={lang} {filled} />
				<input
					value={value('name')}
					oninput={(e) => setValue('name', e.currentTarget.value)}
					placeholder={isDefault ? 'Kategorijos pavadinimas' : `Pavadinimas (${lang.toUpperCase()}); tuščia = ${form.name}`}
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xl font-semibold"
				/>
				{#if !isDefault}
					<label class="block text-sm">
						<span class="text-slate-600">Adresas ({lang.toUpperCase()})</span>
						<div class="mt-1 flex items-center rounded-lg border border-slate-300 bg-white">
							<span class="pl-3 text-xs text-slate-400">/k/</span>
							<input value={translations[lang]?.slug ?? ''} oninput={(e) => (ensure(lang).slug = e.currentTarget.value)} placeholder={slugify(translations[lang]?.name || form.name)} class="w-full rounded-lg px-1 py-2 font-mono text-xs" />
						</div>
					</label>
				{/if}
				<textarea
					value={value('description')}
					oninput={(e) => setValue('description', e.currentTarget.value)}
					rows="8"
					placeholder="Aprašymas (Markdown) – rodomas kategorijos puslapyje"
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
				></textarea>
				<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
					<div class="font-semibold text-slate-700">SEO ({lang.toUpperCase()})</div>
					<label class="block"><span class="text-slate-600">Title</span>
						<input value={value('seo_title')} oninput={(e) => setValue('seo_title', e.currentTarget.value)} placeholder={value('name') || form.name} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
					<label class="block"><span class="text-slate-600">Description</span>
						<textarea value={value('seo_description')} oninput={(e) => setValue('seo_description', e.currentTarget.value)} rows="3" maxlength="320" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"></textarea></label>
					<label class="block"><span class="text-slate-600">Keywords</span>
						<input value={value('seo_keywords')} oninput={(e) => setValue('seo_keywords', e.currentTarget.value)} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
				</div>
				{#if !isDefault}
					<p class="text-xs text-slate-400">Neužpildyti laukai rodomi {defaultLang.toUpperCase()} kalba.</p>
				{/if}
			</div>

			<aside class="space-y-4 text-sm">
				<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
					<label class="block">
						<span class="text-slate-600">Adresas</span>
						<div class="mt-1 flex items-center rounded-lg border border-slate-300">
							<span class="pl-3 text-xs text-slate-400">/k/</span>
							<input value={form.slug} oninput={(e) => { slugTouched = true; form.slug = e.currentTarget.value; }} class="w-full rounded-lg px-1 py-2 font-mono text-xs" />
						</div>
						{#if !isNew}<span class="text-xs text-amber-600">Pakeitus adresą senas nustos veikti.</span>{/if}
					</label>
					<label class="block">
						<span class="text-slate-600">Tėvinė kategorija</span>
						<select bind:value={form.parent_id} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
							<option value={null}>— Šakninė —</option>
							{#each parentOptions as option (option.id)}
								<option value={option.id}>{'  '.repeat(option.level)}{option.level ? '└ ' : ''}{option.name}</option>
							{/each}
						</select>
					</label>
					<label class="block">
						<span class="text-slate-600">Prekių rodymas</span>
						<select bind:value={form.list_template} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
							<option value="grid">Tinklelis</option>
							<option value="list">Sąrašas</option>
						</select>
					</label>
					<label class="flex items-center gap-2"><input type="checkbox" bind:checked={form.is_active} /> Rodoma svetainėje</label>
					<label class="flex items-center gap-2" title="Galioja ir visoms subkategorijoms: tokių prekių krepšeliui paštomatas nesiūlomas">
						<input type="checkbox" bind:checked={form.locker_excluded} /> Netelpa į paštomatą (ir subkategorijos)
					</label>
				</div>

				{#each IMAGES as image (image.kind)}
					{#if image.kind === 'hero'}
						<ImageSlot label={image.label} file={files.hero} bind:url={form.hero_image_url} bind:alt={form.hero_image_alt} bind:removed={removed.hero} altPlaceholder={form.name} onupload={(f) => upload('hero', f)} />
					{:else if image.kind === 'card'}
						<ImageSlot label={image.label} file={files.card} bind:url={form.card_image_url} bind:alt={form.card_image_alt} bind:removed={removed.card} altPlaceholder={form.name} onupload={(f) => upload('card', f)} />
					{:else}
						<ImageSlot label={image.label} file={files.menu_icon} bind:url={form.menu_icon_url} bind:alt={form.menu_icon_alt} bind:removed={removed.menu_icon} altPlaceholder={form.name} onupload={(f) => upload('menu_icon', f)} />
					{/if}
				{/each}
			</aside>
		</div>
	</div>
{/if}
