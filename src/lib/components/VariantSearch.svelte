<script lang="ts">
	import { Search } from '@lucide/svelte';
	import { ApiError, searchVariants, type OpsVariantPicker } from '#lib/api/client';
	import { pushToast } from '#lib/stores/toasts.svelte';

	let {
		onselect,
		placeholder = 'SKU, EAN arba pavadinimas'
	}: { onselect: (v: OpsVariantPicker) => void; placeholder?: string } = $props();

	let q = $state('');
	let results = $state<OpsVariantPicker[]>([]);
	let loading = $state(false);

	async function run() {
		const term = q.trim();
		if (term.length < 2) return;
		loading = true;
		try {
			results = await searchVariants({ q: term, limit: 10 });
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Paieška nepavyko.');
		} finally {
			loading = false;
		}
	}

	function pick(v: OpsVariantPicker) {
		onselect(v);
		results = [];
		q = '';
	}
</script>

<div class="space-y-2">
	<div class="flex gap-2">
		<input
			class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none"
			{placeholder}
			bind:value={q}
			onkeydown={(e) => e.key === 'Enter' && void run()}
		/>
		<button
			type="button"
			class="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
			onclick={() => void run()}
			disabled={loading}
		>
			<Search size={15} /> Ieškoti
		</button>
	</div>
	{#if results.length}
		<ul class="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
			{#each results as v (v.variant_id)}
				<li>
					<button
						type="button"
						class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-sky-50"
						onclick={() => pick(v)}
					>
						<span>
							<span class="font-mono text-xs text-slate-500">{v.sku}</span>
							<span class="ml-2 text-slate-800">{v.product_name || v.name}</span>
						</span>
						<span class="text-xs text-slate-400">likutis {v.stock_available}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
