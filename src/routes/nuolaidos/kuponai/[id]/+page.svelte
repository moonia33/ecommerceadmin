<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page as routePage } from '$app/state';
	import { ArrowLeft, Copy, Save, Shuffle, Trash2 } from '@lucide/svelte';
	import Badge from '#lib/components/Badge.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Spinner from '#lib/components/Spinner.svelte';
	import {
		ApiError,
		createCoupon,
		deleteCoupon,
		fetchCoupon,
		fetchPromoLookups,
		updateCoupon,
		type OpsCouponDetail,
		type OpsCouponPayload,
		type OpsPromoLookups
	} from '#lib/api/client';
	import { formatDateTime, formatMoney } from '#lib/format';
	import { PROMO_STATUS_TONE, dateForSave, generateCouponCode, inputClass, parseWhole, toLocalInput } from '#lib/promotions';
	import { pushToast } from '#lib/stores/toasts.svelte';

	type Kind = 'percent' | 'amount' | 'shipping';

	const isNew = $derived(routePage.params.id === 'naujas');

	let loading = $state(true);
	let loadError = $state('');
	let saving = $state(false);
	let lookups = $state<OpsPromoLookups | null>(null);
	let coupon = $state<OpsCouponDetail | null>(null);

	let code = $state('');
	let name = $state('');
	let isActive = $state(true);
	let kind = $state<Kind>('percent');
	let percent = $state('');
	let amount = $state('');
	let freeShipping = $state(false);
	let shippingAll = $state(true);
	let methodIds = $state<number[]>([]);
	let onDiscounted = $state(false);
	let startAt = $state('');
	let endAt = $state('');
	let limitTotal = $state('');
	let limitPerUser = $state('');

	const used = $derived((coupon?.times_redeemed ?? 0) > 0);

	function apply(c: OpsCouponDetail, copy = false) {
		code = copy ? generateCouponCode() : c.code.toUpperCase();
		name = c.name;
		isActive = copy ? true : c.is_active;
		kind = c.percent_off != null ? 'percent' : c.amount_off_net_eur != null ? 'amount' : 'shipping';
		percent = c.percent_off != null ? String(c.percent_off) : '';
		amount = c.amount_off_net_eur ?? '';
		freeShipping = c.free_shipping;
		methodIds = [...c.free_shipping_method_ids];
		shippingAll = !methodIds.length;
		onDiscounted = c.apply_on_discounted_items;
		startAt = copy ? '' : toLocalInput(c.start_at);
		endAt = copy ? '' : toLocalInput(c.end_at);
		limitTotal = c.usage_limit_total != null ? String(c.usage_limit_total) : '';
		limitPerUser = c.usage_limit_per_user != null ? String(c.usage_limit_per_user) : '';
	}

	function reset() {
		coupon = null;
		code = generateCouponCode();
		name = '';
		isActive = true;
		kind = 'percent';
		percent = '';
		amount = '';
		freeShipping = false;
		shippingAll = true;
		methodIds = [];
		onDiscounted = false;
		startAt = '';
		endAt = '';
		limitTotal = '';
		limitPerUser = '1';
	}

	async function load(id: string, copyFrom: string | null) {
		loading = true;
		loadError = '';
		try {
			lookups = lookups ?? (await fetchPromoLookups());
			if (id === 'naujas') {
				reset();
				if (copyFrom) apply(await fetchCoupon(copyFrom), true);
			} else {
				coupon = await fetchCoupon(id);
				apply(coupon);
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

	const intOrNull = (v: string) => parseWhole(v) ?? null;

	function payload(): OpsCouponPayload {
		return {
			code: code.trim(),
			name: name.trim(),
			is_active: isActive,
			percent_off: kind === 'percent' ? intOrNull(percent) : null,
			amount_off_net_eur: kind === 'amount' ? String(amount).trim().replace(',', '.') || null : null,
			free_shipping: kind === 'shipping' ? true : freeShipping,
			free_shipping_method_ids: shippingAll ? [] : methodIds,
			apply_on_discounted_items: onDiscounted,
			start_at: dateForSave(startAt, coupon?.start_at) ?? null,
			end_at: dateForSave(endAt, coupon?.end_at) ?? null,
			usage_limit_total: intOrNull(limitTotal),
			usage_limit_per_user: intOrNull(limitPerUser)
		};
	}

	async function save() {
		if (kind === 'percent' && parseWhole(percent) === undefined) return pushToast('error', 'Procentas turi būti sveikasis skaičius.');
		if (parseWhole(limitTotal) === undefined || parseWhole(limitPerUser) === undefined)
			return pushToast('error', 'Limitas turi būti sveikasis skaičius.');
		if (dateForSave(startAt, coupon?.start_at) === undefined || dateForSave(endAt, coupon?.end_at) === undefined)
			return pushToast('error', 'Tokio laiko nėra (laikrodžio persukimas). Pasirinkite kitą valandą.');
		if (kind === 'percent' && !intOrNull(percent)) return pushToast('error', 'Įveskite nuolaidos procentą.');
		if (kind === 'amount' && !String(amount).trim()) return pushToast('error', 'Įveskite nuolaidos sumą.');
		if ((kind === 'shipping' || freeShipping) && !shippingAll && !methodIds.length)
			return pushToast('error', 'Pasirinkite bent vieną pristatymo būdą arba „Visiems būdams“.');
		saving = true;
		try {
			const saved = coupon ? await updateCoupon(coupon.id, payload()) : await createCoupon(payload());
			coupon = saved;
			apply(saved);
			pushToast('success', `Kuponas ${saved.code.toUpperCase()} išsaugotas`);
			if (isNew) goto(`/nuolaidos/kuponai/${saved.id}`, { replaceState: true });
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko išsaugoti.');
		} finally {
			saving = false;
		}
	}

	async function toggleActive() {
		if (!coupon) return;
		saving = true;
		try {
			coupon = await updateCoupon(coupon.id, { is_active: !coupon.is_active });
			isActive = coupon.is_active;
			pushToast('success', coupon.is_active ? 'Kuponas įjungtas' : 'Kuponas išjungtas');
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko pakeisti.');
		} finally {
			saving = false;
		}
	}

	async function remove() {
		if (!coupon || !confirm(`Ištrinti kuponą ${coupon.code.toUpperCase()}?`)) return;
		try {
			await deleteCoupon(coupon.id);
			pushToast('success', 'Kuponas ištrintas');
			goto('/nuolaidos/kuponai');
		} catch (e) {
			pushToast('error', e instanceof ApiError ? e.message : 'Nepavyko ištrinti.');
		}
	}

	function toggleMethod(id: number, on: boolean) {
		methodIds = on ? [...methodIds, id] : methodIds.filter((m) => m !== id);
	}

	const labelClass = 'mb-1 block text-sm font-medium text-slate-700';
	const hintClass = 'mt-1 text-xs text-slate-400';
	const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
</script>

<a href="/nuolaidos/kuponai" class="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft size={15} /> Kuponai</a>

{#if loading}
	<Spinner label="Kraunama…" />
{:else if loadError || !lookups}
	<div class="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{loadError || 'Nepavyko įkelti'}</div>
{:else}
	<PageHeader
		title={coupon ? `Kuponas ${coupon.code.toUpperCase()}` : 'Naujas kuponas'}
		subtitle={coupon ? `Panaudota ${coupon.times_redeemed} / ${coupon.usage_limit_total ?? '∞'}` : 'Nuolaidos kodas, kurį klientas įveda krepšelyje.'}
	>
		{#snippet actions()}
			{#if coupon}
				<Badge label={coupon.status_label} tone={PROMO_STATUS_TONE[coupon.status]} />
				<button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={saving} onclick={() => void toggleActive()}>
					{coupon.is_active ? 'Išjungti' : 'Įjungti'}
				</button>
				<a href="/nuolaidos/kuponai/naujas?is={coupon.id}" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><Copy size={15} /> Kopijuoti</a>
				{#if !used}
					<button type="button" class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50" onclick={() => void remove()}><Trash2 size={15} /> Ištrinti</button>
				{/if}
			{/if}
			<button type="button" class="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50" disabled={saving} onclick={() => void save()}>
				<Save size={15} /> {saving ? 'Saugoma…' : 'Išsaugoti'}
			</button>
		{/snippet}
	</PageHeader>

	<div class="mt-5 grid gap-5 lg:grid-cols-2">
		<section class={cardClass}>
			<h2 class="mb-4 text-base font-semibold text-slate-900">Kodas ir nuolaida</h2>
			<label class={labelClass} for="c-code">Kupono kodas</label>
			<div class="flex gap-2">
				<input id="c-code" class={`${inputClass} font-mono uppercase`} bind:value={code} maxlength="40" disabled={used} placeholder="PVZ. RUDUO10" />
				<button type="button" class="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={used} onclick={() => (code = generateCouponCode())}><Shuffle size={15} /> Sugeneruoti</button>
			</div>
			<p class={hintClass}>{used ? 'Panaudoto kupono kodo keisti negalima.' : 'Raidės, skaičiai ir brūkšneliai. Klientas gali įvesti ir mažosiomis.'}</p>

			<label class={`${labelClass} mt-4`} for="c-name">Pavadinimas (vidinis)</label>
			<input id="c-name" class={inputClass} bind:value={name} maxlength="150" placeholder="Pvz. Naujienlaiškis, ruduo" />

			<fieldset class="mt-4">
				<legend class={labelClass}>Nuolaida</legend>
				<div class="flex flex-wrap gap-2">
					{#each [['percent', 'Procentais'], ['amount', 'Suma'], ['shipping', 'Tik nemokamas pristatymas']] as [value, label] (value)}
						<label class={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${kind === value ? 'border-sky-500 bg-sky-50 font-semibold text-sky-700' : 'border-slate-300 text-slate-600'}`}>
							<input type="radio" class="sr-only" name="c-kind" {value} bind:group={kind} />{label}
						</label>
					{/each}
				</div>
				{#if kind === 'percent'}
					<div class="mt-3 flex items-center gap-2">
						<input class={`${inputClass} w-28`} type="number" min="1" max="100" bind:value={percent} aria-label="Procentas" />
						<span class="text-sm text-slate-500">% nuo prekių sumos</span>
					</div>
				{:else if kind === 'amount'}
					<div class="mt-3 flex items-center gap-2">
						<input class={`${inputClass} w-32`} inputmode="decimal" bind:value={amount} aria-label="Suma" placeholder="5.00" />
						<span class="text-sm text-slate-500">€ be PVM nuo prekių sumos</span>
					</div>
				{/if}
			</fieldset>

			<label class="mt-4 flex items-start gap-2 text-sm text-slate-700">
				<input type="checkbox" class="mt-0.5 rounded border-slate-300" bind:checked={onDiscounted} />
				<span>Taikyti ir jau nupigintoms prekėms<span class="block text-xs text-slate-400">Išjungus, kuponas netaikomas prekėms su akcija ar sandėlio nuolaida.</span></span>
			</label>
			<p class={hintClass}>Dovanų kortelėms ir prekėms, pažymėtoms „niekada nenuolaidinti“, kuponas netaikomas.</p>
		</section>

		<section class={cardClass}>
			<h2 class="mb-4 text-base font-semibold text-slate-900">Galiojimas ir limitai</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				<div>
					<label class={labelClass} for="c-start">Galioja nuo</label>
					<input id="c-start" type="datetime-local" class={inputClass} bind:value={startAt} />
				</div>
				<div>
					<label class={labelClass} for="c-end">Galioja iki</label>
					<input id="c-end" type="datetime-local" class={inputClass} bind:value={endAt} />
				</div>
			</div>
			<p class={hintClass}>Tuščia – be apribojimo.</p>
			<div class="mt-4 grid gap-3 sm:grid-cols-2">
				<div>
					<label class={labelClass} for="c-lt">Panaudojimų iš viso</label>
					<input id="c-lt" type="number" min="1" class={inputClass} bind:value={limitTotal} placeholder="Neribota" />
				</div>
				<div>
					<label class={labelClass} for="c-lu">Vienam klientui</label>
					<input id="c-lu" type="number" min="1" class={inputClass} bind:value={limitPerUser} placeholder="Neribota" />
				</div>
			</div>

			<div class="mt-5 border-t border-slate-100 pt-4">
				{#if kind !== 'shipping'}
					<label class="flex items-center gap-2 text-sm font-medium text-slate-700">
						<input type="checkbox" class="rounded border-slate-300" bind:checked={freeShipping} /> Ir nemokamas pristatymas
					</label>
				{/if}
				{#if kind === 'shipping' || freeShipping}
					<div class="mt-3 flex flex-wrap gap-4 text-sm text-slate-700">
						<label class="flex items-center gap-2"><input type="radio" name="c-ship" value={true} bind:group={shippingAll} /> Visiems būdams</label>
						<label class="flex items-center gap-2"><input type="radio" name="c-ship" value={false} bind:group={shippingAll} /> Pasirinktiems</label>
					</div>
					{#if !shippingAll}
						<div class="mt-2 grid gap-1.5 sm:grid-cols-2">
							{#each lookups.shipping_methods as m (m.id)}
								<label class="flex items-center gap-2 text-sm text-slate-700">
									<input type="checkbox" class="rounded border-slate-300" checked={methodIds.includes(m.id)} onchange={(e) => toggleMethod(m.id, e.currentTarget.checked)} />
									{m.name}
								</label>
							{/each}
						</div>
					{/if}
				{/if}
			</div>
		</section>
	</div>

	{#if coupon}
		<section class="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
			<h2 class="border-b border-slate-100 px-5 py-3 text-base font-semibold text-slate-900">Panaudojimai</h2>
			{#if !coupon.redemptions.length}
				<p class="px-5 py-4 text-sm text-slate-500">Kuponas dar nepanaudotas.</p>
			{:else}
				<table class="min-w-full text-left text-sm">
					<thead class="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
						<tr><th class="px-5 py-2 font-medium">Užsakymas</th><th class="px-5 py-2 font-medium">Klientas</th><th class="px-5 py-2 font-medium">Suma</th><th class="px-5 py-2 font-medium">Data</th></tr>
					</thead>
					<tbody>
						{#each coupon.redemptions as r (r.order_id)}
							<tr class="border-t border-slate-100">
								<td class="px-5 py-2"><a class="font-semibold text-sky-700 hover:underline" href="/uzsakymai/{r.order_id}">#{r.order_id}</a></td>
								<td class="px-5 py-2 text-slate-600">{r.customer_email || '—'}</td>
								<td class="px-5 py-2 text-slate-700">{formatMoney(r.order_total_gross)}</td>
								<td class="px-5 py-2 text-slate-500">{formatDateTime(r.created_at)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>
	{/if}
{/if}
