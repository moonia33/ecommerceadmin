<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page as routePage } from '$app/state';
	import { ArrowLeft, ImagePlus, Save } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import LanguageTabs from '#lib/components/cms/LanguageTabs.svelte';
	import { slugify } from '#lib/components/cms/legacy';
	import {
		fetchCmsLookups,
		fetchProductGroup,
		mediaUrl,
		saveProductGroup,
		uploadProductGroupHero,
		type CmsLookups,
		type ProductGroup,
		type ProductGroupTranslation
	} from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const isNew = $derived(routePage.params.id === 'nauja');

	let loading = $state(true);
	let loadError = $state('');
	let saving = $state(false);
	let lookups = $state<CmsLookups | null>(null);
	let lang = $state('lt');
	let groupId = $state<number | null>(null);
	let code = $state('');
	let codeTouched = $state(false);
	let name = $state('');
	let description = $state('');
	let isActive = $state(true);
	let heroImage = $state('');
	let heroImageUrl = $state('');
	let heroImageAlt = $state('');
	let removeHero = $state(false);
	let productCount = $state(0);
	let translations = $state<Record<string, ProductGroupTranslation>>({});

	const defaultLang = $derived(lookups?.default_language ?? 'lt');
	const isDefault = $derived(lang === defaultLang);
	const filled = $derived([
		...(name.trim() ? [defaultLang] : []),
		...Object.values(translations).filter((t) => t.name.trim()).map((t) => t.language_code)
	]);
	const heroPreview = $derived(heroImage && !removeHero ? mediaUrl(heroImage) : heroImageUrl);

	function ensure(c: string) {
		if (!translations[c]) translations[c] = { language_code: c, name: '', description: '' };
		return translations[c];
	}

	function apply(g: ProductGroup) {
		groupId = g.id;
		code = g.code;
		codeTouched = true;
		name = g.name;
		description = g.description;
		isActive = g.is_active;
		heroImage = g.hero_image;
		heroImageUrl = g.hero_image_url;
		heroImageAlt = g.hero_image_alt;
		removeHero = false;
		productCount = g.product_count;
		translations = Object.fromEntries(g.translations.map((t) => [t.language_code, { ...t }]));
	}

	function reset() {
		groupId = null;
		code = '';
		codeTouched = false;
		name = '';
		description = '';
		isActive = true;
		heroImage = '';
		heroImageUrl = '';
		heroImageAlt = '';
		removeHero = false;
		productCount = 0;
		translations = {};
	}

	async function load(id: string) {
		loading = true;
		loadError = '';
		try {
			lookups = await fetchCmsLookups();
			lang = lookups.default_language;
			if (id === 'nauja') reset();
			else if (Number(id) !== groupId) apply(await fetchProductGroup(id));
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

	function setName(value: string) {
		if (!isDefault) {
			ensure(lang).name = value;
			return;
		}
		name = value;
		if (!codeTouched) code = slugify(value);
	}

	function setDescription(value: string) {
		if (isDefault) description = value;
		else ensure(lang).description = value;
	}

	async function save() {
		saving = true;
		try {
			const saved = await saveProductGroup(groupId, {
				code,
				name,
				description,
				is_active: isActive,
				hero_image_url: heroImageUrl,
				hero_image_alt: heroImageAlt,
				remove_hero_image: removeHero,
				translations: Object.values(translations).filter((t) => t.language_code !== defaultLang)
			});
			apply(saved);
			pushToast('success', 'Išsaugota');
			if (isNew) goto(`/kolekcijos/${saved.id}`, { replaceState: true });
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	async function uploadHero(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (!groupId) return pushToast('info', 'Pirma išsaugokite kolekciją');
		try {
			const saved = await uploadProductGroupHero(groupId, file);
			heroImage = saved.hero_image;
			removeHero = false;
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
		<a href="/kolekcijos" class="text-sky-700 hover:underline">← Į kolekcijų sąrašą</a>
	</div>
{:else}
	<div class="space-y-4">
		<PageHeader title={isNew ? 'Nauja kolekcija' : name || 'Kolekcija'} subtitle={isNew ? '' : `Prekių: ${productCount}`}>
			{#snippet actions()}
				<a href="/kolekcijos" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><ArrowLeft size={16} /> Atgal</a>
				<button type="button" onclick={save} disabled={saving} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"><Save size={16} /> Išsaugoti</button>
			{/snippet}
		</PageHeader>

		<div class="grid gap-4 lg:grid-cols-[1fr_320px]">
			<div class="space-y-4">
				<LanguageTabs languages={lookups.languages} bind:current={lang} {filled} />
				<input
					value={isDefault ? name : (translations[lang]?.name ?? '')}
					oninput={(e) => setName(e.currentTarget.value)}
					placeholder={isDefault ? 'Kolekcijos pavadinimas' : `Pavadinimas (${lang.toUpperCase()}); tuščia = ${name}`}
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xl font-semibold"
				/>
				<textarea
					value={isDefault ? description : (translations[lang]?.description ?? '')}
					oninput={(e) => setDescription(e.currentTarget.value)}
					rows="4"
					placeholder="Trumpas tekstas po hero (1–3 sakiniai)"
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
				></textarea>
				{#if !isDefault}
					<p class="text-xs text-slate-400">Neužpildyti laukai rodomi {defaultLang.toUpperCase()} kalba.</p>
				{/if}
			</div>

			<aside class="space-y-4 text-sm">
				<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
					<label class="block">
						<span class="text-slate-600">Adresas</span>
						<div class="mt-1 flex items-center rounded-lg border border-slate-300">
							<span class="pl-3 text-xs text-slate-400">/kolekcijos/</span>
							<input value={code} oninput={(e) => { codeTouched = true; code = e.currentTarget.value; }} class="w-full rounded-lg px-1 py-2 font-mono text-xs" />
						</div>
						{#if !isNew}<span class="text-xs text-amber-600">Pakeitus adresą senas nustos veikti.</span>{/if}
					</label>
					<label class="flex items-center gap-2"><input type="checkbox" bind:checked={isActive} /> Rodoma svetainėje</label>
				</div>

				<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
					<div class="font-semibold text-slate-700">Hero paveikslas</div>
					{#if heroPreview}
						<img src={heroPreview} alt="" class="aspect-video w-full rounded-lg object-cover" />
					{/if}
					{#if heroImage && !removeHero}
						<button type="button" class="text-xs text-rose-600 hover:underline" onclick={() => (removeHero = true)}>Pašalinti įkeltą (po išsaugojimo)</button>
					{/if}
					<label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50">
						<ImagePlus size={16} /> Įkelti
						<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" class="hidden" onchange={uploadHero} />
					</label>
					<label class="block">
						<span class="text-slate-600">arba URL</span>
						<input bind:value={heroImageUrl} type="url" placeholder="https://…" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
						<span class="text-xs text-slate-400">Naudojamas, jei failas neįkeltas.</span>
					</label>
					<label class="block">
						<span class="text-slate-600">Alternatyvus tekstas</span>
						<input bind:value={heroImageAlt} placeholder={name} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
					</label>
				</div>
			</aside>
		</div>
	</div>
{/if}
