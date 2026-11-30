<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page as routePage } from '$app/state';
	import { ArrowLeft, Save } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import ImageSlot from '#lib/components/cms/ImageSlot.svelte';
	import LanguageTabs from '#lib/components/cms/LanguageTabs.svelte';
	import RichEditor from '#lib/components/cms/RichEditor.svelte';
	import SeoFields from '#lib/components/cms/SeoFields.svelte';
	import { slugify } from '#lib/components/cms/legacy';
	import {
		fetchActivities,
		fetchActivity,
		fetchCmsLookups,
		saveActivity,
		uploadActivityImage,
		type ActivityDetail,
		type ActivityIn,
		type ActivityTranslation,
		type CmsLookups,
		type TiptapDoc
	} from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Form = Omit<ActivityIn, 'translations' | 'remove_image'>;
	type TextField = 'name' | 'short_description' | 'seo_title' | 'seo_description';

	const isNew = $derived(routePage.params.id === 'nauja');

	let loading = $state(true);
	let loadError = $state('');
	let saving = $state(false);
	let lookups = $state<CmsLookups | null>(null);
	let areas = $state<ActivityDetail[]>([]);
	let lang = $state('lt');
	let activityId = $state<number | null>(null);
	let codeTouched = $state(false);
	let productCount = $state(0);
	let hasChildren = $state(false);
	let form = $state<Form>(empty());
	let image = $state('');
	let removeImage = $state(false);
	let translations = $state<Record<string, ActivityTranslation>>({});

	const defaultLang = $derived(lookups?.default_language ?? 'lt');
	const isDefault = $derived(lang === defaultLang);
	const filled = $derived([
		...(form.name.trim() ? [defaultLang] : []),
		...Object.values(translations).filter((t) => t.name.trim()).map((t) => t.language_code)
	]);

	function empty(): Form {
		return {
			code: '', name: '', parent_id: null, short_description: '', content_json: null, image_alt: '',
			seo_title: '', seo_description: '', sort_order: 0, is_active: true, min_products: 20
		};
	}

	function ensure(c: string) {
		if (!translations[c]) {
			translations[c] = { language_code: c, name: '', short_description: '', content_json: null, seo_title: '', seo_description: '' };
		}
		return translations[c];
	}

	function apply(a: ActivityDetail, all: ActivityDetail[]) {
		activityId = a.id;
		codeTouched = true;
		productCount = a.product_count;
		hasChildren = all.some((row) => row.parent_id === a.id);
		const { id, image: img, product_count, languages, translations: tr, ...rest } = a;
		form = rest;
		image = img;
		removeImage = false;
		translations = Object.fromEntries(tr.map((t) => [t.language_code, { ...t }]));
	}

	function reset() {
		activityId = null;
		codeTouched = false;
		productCount = 0;
		hasChildren = false;
		form = empty();
		image = '';
		removeImage = false;
		translations = {};
	}

	async function load(id: string) {
		loading = true;
		loadError = '';
		try {
			const [l, all] = await Promise.all([fetchCmsLookups(), fetchActivities()]);
			lookups = l;
			lang = l.default_language;
			areas = all.filter((row) => !row.parent_id);
			if (id === 'nauja') reset();
			else if (Number(id) !== activityId) apply(await fetchActivity(id), all);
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

	function value(field: TextField): string {
		return isDefault ? form[field] : (translations[lang]?.[field] ?? '');
	}

	function setValue(field: TextField, v: string) {
		if (!isDefault) {
			ensure(lang)[field] = v;
			return;
		}
		form[field] = v;
		if (field === 'name' && !codeTouched) form.code = slugify(v).slice(0, 64);
	}

	function setContent(doc: TiptapDoc) {
		if (isDefault) form.content_json = doc;
		else ensure(lang).content_json = doc;
	}

	async function save() {
		saving = true;
		try {
			const saved = await saveActivity(activityId, {
				...form,
				remove_image: removeImage,
				translations: Object.values(translations).filter((t) => t.language_code !== defaultLang)
			});
			const all = await fetchActivities();
			areas = all.filter((row) => !row.parent_id);
			apply(saved, all);
			pushToast('success', 'Išsaugota');
			if (isNew) goto(`/sritys/${saved.id}`, { replaceState: true });
		} catch (error) {
			pushToast('error', error instanceof Error ? error.message : 'Nepavyko išsaugoti');
		} finally {
			saving = false;
		}
	}

	async function upload(file: File) {
		if (!activityId) return pushToast('info', 'Pirma išsaugokite');
		try {
			image = (await uploadActivityImage(activityId, file)).image;
			removeImage = false;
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
		<a href="/sritys" class="text-sky-700 hover:underline">← Į sričių sąrašą</a>
	</div>
{:else}
	<div class="space-y-4">
		<PageHeader
			title={isNew ? 'Nauja sritis / veikla' : form.name || 'Veikla'}
			subtitle={isNew ? '' : `${form.parent_id ? 'Veikla' : 'Sritis'} · prekių: ${productCount}`}
		>
			{#snippet actions()}
				<a href="/sritys" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><ArrowLeft size={16} /> Atgal</a>
				<button type="button" onclick={save} disabled={saving} class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"><Save size={16} /> Išsaugoti</button>
			{/snippet}
		</PageHeader>

		<div class="grid gap-4 lg:grid-cols-[1fr_320px]">
			<div class="space-y-4">
				<LanguageTabs languages={lookups.languages} bind:current={lang} {filled} />
				<input
					value={value('name')}
					oninput={(e) => setValue('name', e.currentTarget.value)}
					placeholder={isDefault ? 'Pavadinimas' : `Pavadinimas (${lang.toUpperCase()}); tuščia = ${form.name}`}
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xl font-semibold"
				/>
				<textarea
					value={value('short_description')}
					oninput={(e) => setValue('short_description', e.currentTarget.value)}
					rows="2"
					maxlength="255"
					placeholder="Trumpas aprašymas (kortelėse ir po antrašte)"
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
				></textarea>
				{#key lang}
					<RichEditor content={isDefault ? form.content_json : (translations[lang]?.content_json ?? null)} onchange={setContent} placeholder="Nusileidimo puslapio įvadas" />
				{/key}
				<SeoFields
					bind:title={() => value('seo_title'), (v) => setValue('seo_title', v)}
					bind:description={() => value('seo_description'), (v) => setValue('seo_description', v)}
					fallbackTitle={value('name') || form.name}
				/>
				{#if !isDefault}
					<p class="text-xs text-slate-400">Neužpildyti laukai rodomi {defaultLang.toUpperCase()} kalba.</p>
				{/if}
			</div>

			<aside class="space-y-4 text-sm">
				<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
					<label class="block">
						<span class="text-slate-600">Kodas (adresas)</span>
						<input value={form.code} oninput={(e) => { codeTouched = true; form.code = e.currentTarget.value; }} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
						{#if !isNew}<span class="text-xs text-amber-600">Pakeitus kodą senas adresas nustos veikti.</span>{/if}
					</label>
					<label class="block">
						<span class="text-slate-600">Sritis</span>
						<select bind:value={form.parent_id} disabled={hasChildren} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-50">
							<option value={null}>— Tai pati sritis —</option>
							{#each areas.filter((a) => a.id !== activityId) as area (area.id)}
								<option value={area.id}>{area.name}</option>
							{/each}
						</select>
						{#if hasChildren}<span class="text-xs text-slate-400">Sritis turi veiklų, todėl negali tapti veikla.</span>{/if}
					</label>
					<label class="block">
						<span class="text-slate-600">Rikiavimas</span>
						<input type="number" bind:value={form.sort_order} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
					</label>
					<label class="block">
						<span class="text-slate-600">Min. prekių, kad būtų rodoma</span>
						<input type="number" min="0" bind:value={form.min_products} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
					</label>
					<label class="flex items-center gap-2"><input type="checkbox" bind:checked={form.is_active} /> Aktyvi</label>
				</div>
				<ImageSlot label="Paveikslas" file={image} bind:alt={form.image_alt} bind:removed={removeImage} withUrl={false} altPlaceholder={form.name} onupload={upload} />
			</aside>
		</div>
	</div>
{/if}
