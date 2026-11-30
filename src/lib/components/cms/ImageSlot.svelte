<script lang="ts">
	import { ImagePlus } from '@lucide/svelte';
	import { mediaUrl } from '#lib/api/client';

	let {
		label,
		file,
		url = $bindable(''),
		alt = $bindable(''),
		removed = $bindable(false),
		altPlaceholder = '',
		withUrl = true,
		onupload
	}: {
		label: string;
		file: string;
		url?: string;
		alt?: string;
		removed?: boolean;
		altPlaceholder?: string;
		withUrl?: boolean;
		onupload: (file: File) => void;
	} = $props();

	const preview = $derived(file && !removed ? mediaUrl(file) : url);

	function pick(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const picked = input.files?.[0];
		input.value = '';
		if (picked) onupload(picked);
	}
</script>

<div class="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
	<div class="font-semibold text-slate-700">{label}</div>
	{#if preview}
		<img src={preview} alt="" class="aspect-video w-full rounded-lg bg-slate-50 object-contain" />
	{/if}
	{#if file && !removed}
		<button type="button" class="text-xs text-rose-600 hover:underline" onclick={() => (removed = true)}>Pašalinti įkeltą (po išsaugojimo)</button>
	{/if}
	<label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50 focus-within:ring-2 focus-within:ring-sky-500">
		<ImagePlus size={16} /> Įkelti
		<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" class="sr-only" onchange={pick} />
	</label>
	{#if withUrl}
		<label class="block">
			<span class="text-slate-600">arba URL</span>
			<input bind:value={url} type="url" placeholder="https://…" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
			<span class="text-xs text-slate-400">Naudojamas, jei failas neįkeltas.</span>
		</label>
	{/if}
	<label class="block">
		<span class="text-slate-600">Alternatyvus tekstas</span>
		<input bind:value={alt} placeholder={altPlaceholder} class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
	</label>
</div>
