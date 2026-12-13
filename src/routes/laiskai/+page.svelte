<script lang="ts">
	import { onMount } from 'svelte';
	import { Send } from '@lucide/svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		ApiError,
		fetchEmailPreview,
		fetchEmailTemplates,
		sendTestEmail,
		type OpsEmailPreview,
		type OpsEmailTemplate
	} from '#lib/api/client';
	import { auth } from '#lib/stores/auth.svelte';
	import { pushToast } from '#lib/stores/toasts.svelte';

	const LANGUAGES = [
		{ code: 'lt', label: 'LT' },
		{ code: 'lv', label: 'LV' },
		{ code: 'pl', label: 'PL' },
		{ code: 'en', label: 'EN' }
	];

	let templates = $state<OpsEmailTemplate[]>([]);
	let selected = $state('');
	let lang = $state('lt');
	let view = $state<'html' | 'text'>('html');
	let preview = $state<OpsEmailPreview | null>(null);
	let loadingList = $state(true);
	let loadingPreview = $state(false);
	let sending = $state(false);
	let toEmail = $state('');
	let requestId = 0;

	async function loadPreview() {
		if (!selected) return;
		const id = ++requestId;
		loadingPreview = true;
		try {
			const res = await fetchEmailPreview(selected, lang);
			if (id === requestId) preview = res;
		} catch (e) {
			if (id === requestId) {
				preview = null;
				pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko įkelti peržiūros.');
			}
		} finally {
			if (id === requestId) loadingPreview = false;
		}
	}

	function choose(key: string) {
		selected = key;
		void loadPreview();
	}

	function chooseLang(code: string) {
		lang = code;
		void loadPreview();
	}

	async function sendTest() {
		if (!selected || sending) return;
		sending = true;
		try {
			const res = await sendTestEmail(selected, { language_code: lang, to_email: toEmail.trim() });
			if (res.ok) pushToast('success', `Bandomasis laiškas įtrauktas į siuntimo eilę: ${res.to_email}`);
			else pushToast('error', 'Nepavyko išsiųsti.');
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko išsiųsti.');
		} finally {
			sending = false;
		}
	}

	onMount(async () => {
		try {
			templates = await fetchEmailTemplates();
			if (templates.length) choose(templates[0].key);
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko įkelti laiškų.');
		} finally {
			loadingList = false;
		}
	});

	const tabClass = (active: boolean) =>
		`rounded-lg px-3 py-1.5 text-sm font-medium ${active ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`;
</script>

<PageHeader title="Laiškai" subtitle="Klientų laiškų peržiūra su pavyzdiniais duomenimis ir bandomasis siuntimas" />

{#if loadingList}
	<div class="mt-10 flex justify-center"><Spinner /></div>
{:else if !templates.length}
	<div class="mt-6"><EmptyState title="Laiškų nėra" /></div>
{:else}
	<div class="mt-5 grid gap-5 lg:grid-cols-[18rem_1fr]">
		<nav class="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm" aria-label="Laiškai">
			{#each templates as t (t.key)}
				<button
					type="button"
					class={`block w-full rounded-lg px-3 py-2 text-left text-sm ${selected === t.key ? 'bg-sky-50 text-sky-700' : 'text-slate-700 hover:bg-slate-50'}`}
					onclick={() => choose(t.key)}
				>
					<span class="block font-medium">{t.title}</span>
					<span class="block font-mono text-xs text-slate-400">{t.key}</span>
				</button>
			{/each}
		</nav>

		<section class="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm">
			<div class="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
				<div class="inline-flex rounded-xl border border-slate-200 p-1" role="group" aria-label="Kalba">
					{#each LANGUAGES as l (l.code)}
						<button type="button" class={tabClass(lang === l.code)} onclick={() => chooseLang(l.code)}>
							{l.label}
						</button>
					{/each}
				</div>
				<div class="inline-flex rounded-xl border border-slate-200 p-1" role="group" aria-label="Versija">
					<button type="button" class={tabClass(view === 'html')} onclick={() => (view = 'html')}>HTML</button>
					<button type="button" class={tabClass(view === 'text')} onclick={() => (view = 'text')}>Tekstas</button>
				</div>
				<div class="ml-auto flex flex-wrap items-center gap-2">
					<input
						type="email"
						class="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none"
						placeholder={auth.user?.email || 'el. paštas'}
						bind:value={toEmail}
						aria-label="Gavėjas"
					/>
					<button
						type="button"
						class="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
						disabled={sending || !preview}
						onclick={() => void sendTest()}
					>
						<Send size={15} /> Siųsti bandomąjį
					</button>
				</div>
			</div>

			{#if loadingPreview && !preview}
				<div class="flex justify-center p-10"><Spinner /></div>
			{:else if preview}
				<div class="border-b border-slate-100 px-4 py-3 text-sm">
					<span class="text-slate-400">Tema:</span>
					<span class="font-medium text-slate-800">{preview.subject}</span>
				</div>
				<div class={loadingPreview ? 'opacity-60' : ''}>
					{#if view === 'html'}
						<iframe
							title="Laiško peržiūra"
							class="h-[75vh] w-full rounded-b-2xl bg-slate-50"
							sandbox=""
							srcdoc={preview.body_html}
						></iframe>
					{:else}
						<pre class="max-h-[75vh] overflow-auto p-4 font-mono text-sm whitespace-pre-wrap text-slate-700">{preview.body_text}</pre>
					{/if}
				</div>
			{/if}
		</section>
	</div>
{/if}
