<script module lang="ts">
	import type { OpsLookupOption } from '#lib/api/client';

	export type SelectOption = {
		value: string;
		label: string;
		depth?: number;
		meta?: string;
		search?: string;
	};

	export function lookupToSelectOptions(
		items: OpsLookupOption[],
		opts?: { hierarchical?: boolean; prefix?: SelectOption[] }
	): SelectOption[] {
		const out: SelectOption[] = [...(opts?.prefix ?? [])];
		const stack: string[] = [];
		for (const item of items) {
			const depth = opts?.hierarchical ? Math.max(0, item.depth ?? 0) : 0;
			stack.length = depth;
			const parentPath = stack.join(' / ');
			stack[depth] = item.name;
			out.push({
				value: String(item.id),
				label: item.name,
				depth,
				meta: parentPath || undefined,
				search: parentPath ? `${item.name} ${parentPath}` : item.name
			});
		}
		return out;
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { Check, ChevronDown, Search, X } from '@lucide/svelte';

	let {
		options,
		value = $bindable(''),
		placeholder = 'Pasirinkite…',
		searchPlaceholder = 'Ieškoti…',
		emptyText = 'Nieko nerasta',
		ariaLabel,
		id,
		disabled = false,
		clearable = false,
		size = 'md',
		class: className = '',
		onchange
	}: {
		options: SelectOption[];
		value?: string;
		placeholder?: string;
		searchPlaceholder?: string;
		emptyText?: string;
		ariaLabel?: string;
		id?: string;
		disabled?: boolean;
		clearable?: boolean;
		size?: 'sm' | 'md';
		class?: string;
		onchange?: (value: string) => void;
	} = $props();

	const uid = $props.id();
	const listboxId = `${uid}-listbox`;

	let open = $state(false);
	let query = $state('');
	let activeIndex = $state(0);

	let triggerEl = $state<HTMLButtonElement | null>(null);
	let popoverEl = $state<HTMLDivElement | null>(null);
	let searchEl = $state<HTMLInputElement | null>(null);
	let listEl = $state<HTMLUListElement | null>(null);

	let popoverStyle = $state('');

	function fold(text: string): string {
		return text
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase();
	}

	const normalizedOptions = $derived(
		options.map((opt) => ({
			opt,
			haystack: fold(opt.search ?? (opt.meta ? `${opt.label} ${opt.meta}` : opt.label))
		}))
	);

	const selectedOption = $derived(options.find((o) => o.value === value) ?? null);

	const filtered = $derived.by(() => {
		const tokens = fold(query).trim().split(/\s+/).filter(Boolean);
		if (tokens.length === 0) return options;
		return normalizedOptions
			.filter(({ haystack }) => tokens.every((t) => haystack.includes(t)))
			.map(({ opt }) => opt);
	});

	const hasQuery = $derived(query.trim().length > 0);
	const activeOptionId = $derived(
		filtered.length > 0 && activeIndex >= 0 && activeIndex < filtered.length
			? `${listboxId}-opt-${activeIndex}`
			: undefined
	);

	function updatePosition() {
		if (!triggerEl) return;
		const rect = triggerEl.getBoundingClientRect();
		if (rect.bottom < 0 || rect.top > window.innerHeight || rect.width === 0) {
			closeMenu(false);
			return;
		}
		const margin = 8;
		const minWidth = Math.max(rect.width, size === 'sm' ? 256 : 240);
		const maxWidth = Math.min(360, window.innerWidth - margin * 2);
		const width = Math.min(Math.max(minWidth, rect.width), maxWidth);

		let left = rect.left;
		if (left + width > window.innerWidth - margin) {
			left = Math.max(margin, window.innerWidth - margin - width);
		}

		const spaceBelow = window.innerHeight - rect.bottom - margin;
		const spaceAbove = rect.top - margin;
		const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
		const maxListHeight = Math.max(140, Math.min(288, (openUp ? spaceAbove : spaceBelow) - 56));

		if (openUp) {
			const bottom = window.innerHeight - rect.top + 4;
			popoverStyle = `left:${left}px;bottom:${bottom}px;width:${width}px;--ss-max-h:${maxListHeight}px;`;
		} else {
			const top = rect.bottom + 4;
			popoverStyle = `left:${left}px;top:${top}px;width:${width}px;--ss-max-h:${maxListHeight}px;`;
		}
	}

	async function openMenu() {
		if (disabled) return;
		open = true;
		query = '';
		const currentIdx = options.findIndex((o) => o.value === value);
		activeIndex = currentIdx >= 0 ? currentIdx : 0;
		updatePosition();
		await tick();
		searchEl?.focus();
		scrollActiveIntoView();
	}

	function closeMenu(returnFocus = false) {
		if (!open) return;
		open = false;
		query = '';
		if (returnFocus) triggerEl?.focus();
	}

	function selectOption(opt: SelectOption) {
		const changed = opt.value !== value;
		value = opt.value;
		closeMenu(true);
		if (changed) onchange?.(opt.value);
	}

	function clearSelection(e: MouseEvent) {
		e.stopPropagation();
		if (disabled || value === '') return;
		value = '';
		onchange?.('');
	}

	function scrollActiveIntoView() {
		if (!listEl) return;
		const item = listEl.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`);
		item?.scrollIntoView({ block: 'nearest' });
	}

	function onSearchKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			if (filtered.length > 0) {
				activeIndex = (activeIndex + 1) % filtered.length;
				scrollActiveIntoView();
			}
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			if (filtered.length > 0) {
				activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
				scrollActiveIntoView();
			}
		} else if (e.key === 'Enter') {
			e.preventDefault();
			const target = filtered[activeIndex];
			if (target) selectOption(target);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			e.stopPropagation();
			closeMenu(true);
		} else if (e.key === 'Tab') {
			closeMenu(false);
		}
	}

	$effect(() => {
		// Reset active highlight when filtered list changes
		const len = filtered.length;
		if (activeIndex >= len) activeIndex = Math.max(0, len - 1);
	});

	$effect(() => {
		if (!open) return;
		const onPointerDown = (e: PointerEvent) => {
			const target = e.target as Node | null;
			if (!target) return;
			if (triggerEl?.contains(target) || popoverEl?.contains(target)) return;
			closeMenu(false);
		};
		const onScrollOrResize = (e: Event) => {
			if (e.type === 'scroll' && popoverEl?.contains(e.target as Node | null)) return;
			updatePosition();
		};
		document.addEventListener('pointerdown', onPointerDown, true);
		window.addEventListener('scroll', onScrollOrResize, true);
		window.addEventListener('resize', onScrollOrResize);
		return () => {
			document.removeEventListener('pointerdown', onPointerDown, true);
			window.removeEventListener('scroll', onScrollOrResize, true);
			window.removeEventListener('resize', onScrollOrResize);
		};
	});

	const showClear = $derived(clearable && value !== '' && !disabled);
	const triggerPadding = $derived(
		size === 'sm'
			? showClear
				? 'py-1 pr-2 pl-2 text-xs'
				: 'px-2 py-1 text-xs'
			: showClear
				? 'py-2 pr-3 pl-3 text-sm'
				: 'px-3 py-2 text-sm'
	);
</script>

<div class={`relative inline-block ${className}`}>
	<button
		bind:this={triggerEl}
		{id}
		type="button"
		{disabled}
		aria-label={ariaLabel}
		aria-haspopup="listbox"
		aria-expanded={open}
		title={selectedOption?.meta ? `${selectedOption.meta} / ${selectedOption.label}` : (selectedOption?.label ?? placeholder)}
		class={`flex w-full items-center justify-between gap-1.5 rounded-lg border bg-white text-left transition-colors focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${triggerPadding} ${
			open ? 'border-sky-500 ring-2 ring-sky-200' : size === 'sm' ? 'border-slate-200 hover:border-slate-300' : 'border-slate-300 hover:border-slate-400'
		}`}
		onclick={() => (open ? closeMenu(false) : void openMenu())}
	>
		<span class={`truncate ${showClear ? 'pr-5' : ''} ${selectedOption && selectedOption.value !== '' ? 'text-slate-700' : 'text-slate-500'}`}>
			{selectedOption ? selectedOption.label : placeholder}
		</span>
		<ChevronDown size={size === 'sm' ? 13 : 15} class={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
	</button>
	{#if showClear}
		<button
			type="button"
			aria-label="Išvalyti pasirinkimą"
			class={`absolute top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 ${size === 'sm' ? 'right-6' : 'right-7'}`}
			onclick={clearSelection}
		>
			<X size={size === 'sm' ? 12 : 14} />
		</button>
	{/if}

	{#if open}
		<div
			bind:this={popoverEl}
			style={popoverStyle}
			class="fixed z-[70] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5"
		>
			<div class="relative border-b border-slate-100 p-2">
				<Search size={14} class="pointer-events-none absolute top-1/2 left-4.5 -translate-y-1/2 text-slate-400" />
				<input
					bind:this={searchEl}
					type="text"
					role="combobox"
					aria-expanded="true"
					aria-autocomplete="list"
					aria-controls={listboxId}
					aria-activedescendant={activeOptionId}
					aria-label={ariaLabel ? `${ariaLabel} paieška` : searchPlaceholder}
					class="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-7 pl-8 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-200 focus:outline-none"
					placeholder={searchPlaceholder}
					bind:value={query}
					onkeydown={onSearchKeydown}
				/>
				{#if query}
					<button
						type="button"
						class="absolute top-1/2 right-3.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600"
						aria-label="Išvalyti paiešką"
						onclick={() => {
							query = '';
							activeIndex = 0;
							searchEl?.focus();
						}}
					>
						<X size={13} />
					</button>
				{/if}
			</div>

			<ul
				bind:this={listEl}
				id={listboxId}
				role="listbox"
				style="max-height: var(--ss-max-h, 260px);"
				class="overflow-y-auto py-1 text-sm"
			>
				{#if filtered.length === 0}
					<li class="px-3 py-4 text-center text-xs text-slate-400">{emptyText}</li>
				{:else}
					{#each filtered as opt, i (opt.value)}
						{@const isSelected = opt.value === value}
						{@const isActive = i === activeIndex}
						<li
							id={`${listboxId}-opt-${i}`}
							role="option"
							aria-selected={isSelected}
							data-idx={i}
							class={`flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 select-none ${
								isActive
									? 'bg-sky-50 text-sky-900'
									: isSelected
										? 'bg-slate-50 text-slate-900'
										: 'text-slate-700 hover:bg-slate-50'
							}`}
							style={!hasQuery && opt.depth ? `padding-left: ${12 + Math.min(opt.depth, 6) * 14}px;` : undefined}
							onmouseenter={() => (activeIndex = i)}
							onmousedown={(e) => {
								if (e.button !== 0) return;
								e.preventDefault();
								selectOption(opt);
							}}
						>
							<span class="min-w-0 flex-1">
								<span class={`block truncate ${isSelected ? 'font-semibold' : ''}`}>{opt.label}</span>
								{#if hasQuery && opt.meta}
									<span class="block truncate text-[11px] text-slate-400">{opt.meta}</span>
								{/if}
							</span>
							{#if isSelected}
								<Check size={14} class="shrink-0 text-sky-600" />
							{/if}
						</li>
					{/each}
				{/if}
			</ul>
		</div>
	{/if}
</div>
