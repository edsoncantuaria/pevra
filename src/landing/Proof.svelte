<script lang="ts">
  import { addDays, dayKey, daysFrom, startOfDay } from '../lib/availability';
  import { contractNumber, overlaps, receiptNumber, rentalDays, settleReturn } from '../lib/domain';
  import { weekday } from '../lib/format';
  import { app, fmtDay, money, t } from '../lib/store.svelte';
  import Icon from '../ui/Icon.svelte';
  import Segmented from '../ui/Segmented.svelte';

  const DAILY = 38000, DEPOSIT = 100000, DAMAGE = 30000;
  const base = addDays(startOfDay(new Date()), 1);
  const days = daysFrom(base, 10);
  const busy = { from: 3, to: 5 }; // índices dos dias ocupados (Obra Exemplo)
  const at = (i: number, h: number) => new Date(days[i].getFullYear(), days[i].getMonth(), days[i].getDate(), h).toISOString();
  let a = $state<number | null>(null); let b = $state<number | null>(null); let stage = $state(0); let damaged = $state('ok'); let clash = $state(false);

  const range = $derived(a !== null && b !== null ? { from: Math.min(a, b), to: Math.max(a, b) } : null);
  const nDays = $derived(range ? rentalDays(at(range.from, 8), at(range.to, 18)) : 0);
  const stages = ['proofS1', 'proofS2', 'proofS3', 'proofS4', 'proofS5'] as const;
  const number = $derived(range ? contractNumber(days[range.from], `EX${range.from}${range.to}`.padEnd(6, '0')) : '');
  const settle = $derived(range ? settleReturn({ pickedUpAt: at(range.from, 8), returnedAt: at(range.to, 18), dailyCents: DAILY, damageCents: damaged === 'ok' ? 0 : DAMAGE, deductDeposit: true, depositCents: DEPOSIT }) : null);
  const total = $derived(settle ? settle.chargeTotal : 0);
  const half = $derived(Math.round(total / 2));

  function pick(i: number) {
    if (stage > 0) return;
    clash = false;
    if (a === null || b !== null) { a = i; b = null; return; }
    const from = Math.min(a, i), to = Math.max(a, i);
    if (overlaps(at(from, 8), at(to, 18), at(busy.from, 8), at(busy.to, 18))) { clash = true; b = i; return; }
    b = i;
  }
  const reset = () => { a = b = null; stage = 0; damaged = 'ok'; clash = false; };
  const go = [() => { if (range && !clash) stage = 1; }, () => (stage = 2), () => (stage = 3), () => (stage = 4), reset];
  const goLabel = ['proofGo1', 'proofGo2', 'proofGo3', 'proofGo4', 'proofReset'] as const;
  const canGo = $derived(stage > 0 || (!!range && !clash));
</script>

<section class="proof" id="prova" aria-labelledby="proof-h">
  <div class="proof-head"><h2 id="proof-h">{t('proofTitle')}</h2><p class="muted">{t('proofLead')}</p></div>
  <div class="proof-card">
    <ol class="stages" aria-label={t('proofTitle')}>
      {#each stages as s, i}<li class:on={i === stage} class:done={i < stage} aria-current={i === stage ? 'step' : undefined}>{t(s)}</li>{/each}
    </ol>
    <div class="proof-eq"><span class="brand-mark"><Icon name="brand" size={18} /></span><strong>{t('proofEquip')}</strong>
      <span class="tag {stage >= 2 && stage < 3 ? 'rua' : stage === 1 ? 'reservado' : 'galpao'}">{t(stage >= 2 && stage < 3 ? 'rua' : stage === 1 ? 'reservado' : 'galpao')}</span></div>
    <div class="strip" role="group" aria-label={t('proofPick')}>
      {#each days as d, i}
        <button class="sday" class:wknd={d.getDay() === 0 || d.getDay() === 6} class:busy={i >= busy.from && i <= busy.to} class:pick={range && i >= range.from && i <= range.to && !clash}
          aria-pressed={range ? i >= range.from && i <= range.to : false} disabled={stage > 0} onclick={() => pick(i)}>
          <small>{weekday(app.lang, d)}</small><b class="num">{d.getDate()}</b>{#if i >= busy.from && i <= busy.to}<span class="sr-only">{t('legendBusy')}</span>{/if}</button>
      {/each}
      <span class="sbar busybar" style="grid-column:{busy.from + 1} / span {busy.to - busy.from + 1}">{t('proofBusy')}</span>
      {#if range}<span class="sbar chosen" class:clash class:out={stage >= 2 && stage < 3} class:back={stage >= 3} style="grid-column:{range.from + 1} / span {range.to - range.from + 1}"
        >{nDays} × {money(DAILY)}</span>{/if}
    </div>
    <p class="proof-msg" role="status" aria-live="polite">
      {#if clash}<span class="bad">{t('proofClash', { a: fmtDay(days[busy.from]), b: fmtDay(days[busy.to]) })}</span>
      {:else if stage === 0 && range}{t('proofFree', { n: nDays, v: money(nDays * DAILY) })}
      {:else if stage === 0}{t('proofPick')}
      {:else if stage === 1}{t('proofContract', { n: number, v: money(DEPOSIT) })}
      {:else if stage === 2}{t('proofOut')}
      {:else if stage === 3}{t('proofInspect')}: {damaged === 'ok' ? t('condOk') : `${t('condDamage')} ${money(DAMAGE)}`}
      {:else}{t('proofReceipt', { n: receiptNumber(days[0], `EX${a}${b}`), p: money(half), r: money(total - half) })}{/if}
    </p>
    {#if stage === 3}<Segmented label={t('condition')} value={damaged} onpick={(v) => (damaged = v)} options={[{ value: 'ok', label: t('condOk') }, { value: 'avaria', label: t('condDamage') }]} />{/if}
    <div class="proof-actions">
      <button class="btn" disabled={!canGo} onclick={go[stage]}>{t(goLabel[stage])}<Icon name="arrowRight" size={16} /></button>
      {#if stage > 0 && stage < 4}<button class="btn ghost" onclick={reset}>{t('proofReset')}</button>{/if}
    </div>
  </div>
</section>
