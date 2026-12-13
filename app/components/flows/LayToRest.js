'use client'

import { useEffect, useRef, useState } from 'react'
import {
  NOT_MATCHING,
  postJson,
  solscanTx,
  waitForOutcome,
  walletOutcomeOf
} from '@/app/components/flows/post'
import {
  burnResultOf,
  holdsSheet,
  isFinalOutcome,
  isTickedFor
} from '@/app/components/flows/results'
import { BURN_LIMITS, BURN_RULE, tokenAmountText } from '@/app/components/flows/words'
import { isPast, useExpired } from '@/app/components/flows/useExpiry'
import { Pet } from '@/app/components/pet/Pet'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { WalletPicker } from '@/app/components/shell/WalletPicker'
import { Sheet, useHoldSheet } from '@/app/components/sheet/Sheet'
import { plural } from '@/app/lib/format'
import { sharePetOf } from '@/app/lib/share/pet'
import { play } from '@/app/lib/sound'
import { shortAddress } from '@/app/lib/solana/address'
import { LAY_TO_REST_LIMITS, QUOTE_LIFETIME_MS } from '@/app/lib/solana/constants'
import { layToRestTransactionProblem } from '@/app/lib/solana/inspect'
import { useWallet } from '@/app/lib/solana/wallet'

const STATUS_PATH = '/api/lay-to-rest/status'

// Reading a big wallet without a Coingecko key can take minutes. Past this we stop waiting.
const PREPARE_TIMEOUT_MS = 240_000

const lamportsToSolText = (lamports) => {
  const sol = Number(lamports) / 1e9

  return `${ sol.toLocaleString('en-US', { maximumFractionDigits: 5 }) } SOL`
}

const sumLamports = (items, field) => items.reduce((total, item) => total + BigInt(item[field]), 0n)

const nameOf = (mint, { tokens, cards }) => {
  const card = cards.find((item) => item.state.address === mint)
  const token = tokens?.[mint]

  return token?.symbol || token?.name || card?.state.symbol || shortAddress(mint)
}

// An empty account has nothing to burn: it is only closed for its deposit.
const burnNoteOf = (item) => (item.burnAmount === '0'
  ? 'Empty account, only closed'
  : `Burns all ${ tokenAmountText(item.burnUiAmount) } tokens`)

const burnsOf = (transactions) => transactions.flatMap((transaction) => transaction.holdings)

const isConfirmed = (result) => result.outcome === 'confirmed'

const Row = ({ title, note, side }) => (
  <li className='flex items-start justify-between gap-3 py-2'>
    <span className='flex flex-col'>
      <span className='text-sm font-extrabold'>{title}</span>
      {note && <span className='text-xs' style={{ color: 'var(--ink-soft)' }}>{note}</span>}
    </span>
    {side && <span className='shrink-0 text-sm font-bold'>{side}</span>}
  </li>
)

const Box = ({ children, tone = 'line' }) => (
  <div
    className='rounded-2xl border-2 px-3 py-1'
    style={{ borderColor: `var(--${ tone })`, background: 'var(--paper)' }}
  >
    {children}
  </div>
)

const ListSection = ({ title, tone, children }) => (
  <div className='flex flex-col gap-1'>
    <h3 className='text-sm font-extrabold'>{title}</h3>
    <Box tone={tone}>
      <ul className='divide-y-2 divide-(--line)'>{children}</ul>
    </Box>
  </div>
)

/**
 * Which ghosts get burned and closed, which are skipped and why, and the SOL that comes back.
 * `from` skips transactions that were already sent. Pure display, so the lab can show it.
 */
export const LayToRestPlan = ({ plan, cards, from = 0 }) => {
  const remaining = plan.transactions.slice(from)
  const burns = burnsOf(remaining)
  const names = { tokens: plan.tokens, cards }
  const rent = sumLamports(remaining, 'rentLamports')
  const fee = sumLamports(remaining, 'networkFeeLamports')

  return (
    <div className='flex flex-col gap-3'>
      {burns.length > 0 && (
        <ListSection title={`To burn and close (${ burns.length })`}>
          {burns.map((item) => (
            <Row
              key={item.tokenAccount}
              title={nameOf(item.mint, names)}
              note={burnNoteOf(item)}
              side={`+${ lamportsToSolText(item.rentLamports) }`}
            />
          ))}
        </ListSection>
      )}
      {plan.skipped.length > 0 && (
        <ListSection title={`Left alone (${ plan.skipped.length })`}>
          {plan.skipped.map((item) => (
            <Row
              key={`${ item.mint }${ item.tokenAccount }`}
              title={nameOf(item.mint, names)}
              note={item.reason}
            />
          ))}
        </ListSection>
      )}
      {burns.length > 0 && (
        <p className='text-sm font-bold'>
          You get back about {lamportsToSolText(rent)}. Network fee about
          {' '}{lamportsToSolText(fee)}.
          {remaining.length > 1 && ` Your wallet asks ${ remaining.length } times, once per tap.`}
        </p>
      )}
    </div>
  )
}

const RESULT_WORDS = {
  confirmed: {
    title: 'Burned and closed',
    note: (item) => `${ lamportsToSolText(item.rentLamports) } came back to your wallet.`
  },
  failed: {
    title: 'Not closed',
    note: () => 'The network turned it down. Only the small network fee was paid.'
  },
  expired: {
    title: 'Most likely not closed',
    note: () => 'It most likely did not go through. Check Solscan before you try again.'
  },
  notSent: {
    title: 'Not closed',
    note: (item, result) => result.message
  },
  unknown: {
    title: 'Not sure yet',
    note: (item, result) => result.message ??
      'We could not confirm this one yet. Check it on Solscan before you try again.'
  }
}

const resultTone = (results) => {
  const allDone = results.every(isConfirmed)

  return allDone ? 'good' : 'watch'
}

// One row per token account in a sent transaction.
const rowsOf = (result) => result.holdings.map((item) => ({ item, result }))

/**
 * What happened to each ghost after the wallet was asked, one line per token account, so it is
 * clear which were closed and which were not. Pure display, so the lab can show it.
 * @param {{ results: { holdings: Object[], tokens: Object, outcome: string,
 *   signature?: string, message?: string }[], cards: Object[] }} props
 */
export const LayToRestResults = ({ results, cards }) => {
  const rows = results.flatMap(rowsOf)

  return (
    <ListSection title='What happened' tone={resultTone(results)}>
      {rows.map(({ item, result }) => {
        const words = RESULT_WORDS[result.outcome] ?? RESULT_WORDS.unknown
        const name = nameOf(item.mint, { tokens: result.tokens, cards })

        return (
          <Row
            key={item.tokenAccount}
            title={`${ name }: ${ words.title }`}
            note={words.note(item, result)}
            side={result.signature && (
              <a
                href={solscanTx(result.signature)}
                target='_blank'
                rel='noreferrer'
                className='toy-link text-xs'
              >
                Solscan
              </a>
            )}
          />
        )
      })}
    </ListSection>
  )
}

const WARNING = 'This burns the tokens for good. Nobody can undo it, not even us. Going by ' +
  `CoinGecko and Jupiter, each one is worth $${ LAY_TO_REST_LIMITS.maxValueUsd } or less, and ` +
  'closing its account gives back the small SOL deposit it was holding.'

const GhostList = ({ cards }) => (
  <ul className='flex flex-col gap-2'>
    {cards.map((card) => (
      <li key={card.state.address} className='flex items-center gap-3'>
        <Pet state={card.state} size={64} />
        <span className='flex flex-col'>
          <span className='text-sm font-extrabold'>{card.state.symbol}</span>
          <span className='text-xs' style={{ color: 'var(--ink-soft)' }}>
            {card.state.headline}
          </span>
        </span>
      </li>
    ))}
  </ul>
)

const Muted = ({ children, pulse = false }) => (
  <p
    className={`text-sm font-bold ${ pulse ? 'animate-pulse' : '' }`}
    style={{ color: 'var(--ink-soft)' }}
  >
    {children}
  </p>
)

const burnLabelOf = ({ flow, expired }) => {
  if (flow.phase === 'signing') return 'Check your wallet…'
  if (expired) return 'This list is out of date. Check again'

  const total = flow.plan.transactions.length
  const count = flow.plan.transactions[flow.next].holdings.length
  const steps = total > 1 ? ` (step ${ flow.next + 1 } of ${ total })` : ''

  return `Burn ${ plural(count, 'ghost') } for good${ steps }`
}

const Confirm = ({ flow, expired, sure, onSure, onBurn, onRefresh }) => {
  const locked = (!sure && !expired) || flow.phase === 'signing'

  return (
    <>
      <p
        className='rounded-xl border-2 px-3 py-2 text-sm font-bold'
        style={{ borderColor: 'var(--bad)', background: 'var(--bad-soft)' }}
      >
        {WARNING}
      </p>
      <p className='text-sm font-bold'>{BURN_LIMITS}</p>
      <label className='flex cursor-pointer items-start gap-2 text-sm font-bold'>
        <input
          type='checkbox'
          className='mt-0.5 h-5 w-5'
          style={{ accentColor: 'var(--bad)' }}
          checked={sure}
          onChange={(event) => onSure(event.target.checked)}
        />
        I understand these tokens are burned for good.
      </label>
      <button
        type='button'
        className='toy-button toy-button-danger'
        disabled={locked}
        onClick={expired ? onRefresh : onBurn}
      >
        {burnLabelOf({ flow, expired })}
      </button>
    </>
  )
}

const hasPlan = (flow) => Boolean(flow.plan)

const remainingOf = (flow) => (hasPlan(flow) ? flow.plan.transactions.length - flow.next : 0)

const isAllDone = (flow) => flow.phase === 'stopped' &&
  remainingOf(flow) === 0 &&
  flow.results.every(isConfirmed)

// The server takes a limited number of ghosts per run and says when it left out some that could
// be burned.
const perRunText = (plan) => `This run checks up to ${ plan.perRun } ghosts. The others wait ` +
  'for the next run.'

const untriedText = (flow) => {
  const count = burnsOf(flow.plan.transactions.slice(flow.next)).length

  return `Not tried, so nothing happened to them: ${ plural(count, 'ghost') }.`
}

// Why one transaction of the plan must not go to the wallet, or null when it matches its list.
const planItemProblem = (item, owner) => {
  return layToRestTransactionProblem(item.transaction, { owner, holdings: item.holdings })
}

const verifiedPlan = (plan, owner) => {
  const mismatch = plan.transactions.some((item) => planItemProblem(item, owner))

  if (mismatch) throw new Error(NOT_MATCHING)

  return plan
}

// Asks the server for a fresh plan and checks every transaction in it. Resolves to the changes
// for the flow state, so callers decide when to apply them.
const loadPlan = async ({ wallet, mints }) => {
  const body = mints.length > 0
    ? { owner: wallet, mints }
    : { owner: wallet }

  try {
    const answer = await postJson('/api/lay-to-rest', body, { timeoutMs: PREPARE_TIMEOUT_MS })
    const plan = verifiedPlan(answer, wallet)

    return { phase: 'ready', plan, builtAt: Date.now(), next: 0, message: null }
  } catch (error) {
    return { phase: 'failed', plan: null, message: error.message }
  }
}

const mintsOf = (mintList) => (mintList ? mintList.split(',') : [])

const CheckAgain = ({ onClick }) => (
  <button type='button' className='toy-button self-start' onClick={onClick}>
    Check again
  </button>
)

const RuleNote = () => <p className='text-xs' style={{ color: 'var(--muted)' }}>{BURN_RULE}</p>

// A plan that is ready to burn: the lists, the per-run note and the confirm step.
const ReadyView = ({ flow, cards, expired, sure, onSure, onBurn, onRefresh }) => (
  <>
    <LayToRestPlan plan={flow.plan} cards={cards} from={flow.next} />
    {flow.plan.more === true && <Muted>{perRunText(flow.plan)}</Muted>}
    {remainingOf(flow) > 0 && (
      <Confirm
        flow={flow}
        expired={expired}
        sure={sure}
        onSure={onSure}
        onBurn={onBurn}
        onRefresh={onRefresh}
      />
    )}
  </>
)

const START = { phase: 'preparing', plan: null, builtAt: null, next: 0, results: [], message: null }

const OwnerFlow = ({ wallet, mints, cards, onDone }) => {
  const { account, signAndSend } = useWallet()
  const [flow, setFlow] = useState(START)
  const [tickedPlan, setTickedPlan] = useState(null)
  const busy = useRef(false)
  const expired = useExpired(flow.phase === 'ready' ? flow.builtAt : null, QUOTE_LIFETIME_MS)
  const mintList = mints?.join(',') ?? ''

  useHoldSheet(holdsSheet(flow.phase))

  const update = (changes) => setFlow((current) => ({ ...current, ...changes }))

  const sure = isTickedFor(tickedPlan, flow.plan)
  const tick = (checked) => setTickedPlan(checked ? flow.plan : null)

  useEffect(() => {
    let cancelled = false

    loadPlan({ wallet, mints: mintsOf(mintList) }).then((changes) => {
      if (!cancelled) setFlow((current) => ({ ...current, ...changes }))
    })

    return () => {
      cancelled = true
    }
  }, [wallet, mintList])

  const refresh = async () => {
    if (busy.current) return

    busy.current = true

    // Only what is truly burned and closed stays on the list. The new plan shows the rest again.
    setFlow((current) => ({
      ...current,
      phase: 'preparing',
      results: current.results.filter(isConfirmed)
    }))

    update(await loadPlan({ wallet, mints: mintsOf(mintList) }))
    busy.current = false
  }

  const finish = (result) => {
    setFlow((current) => {
      const next = current.next + 1
      const more = next < current.plan.transactions.length
      const goOn = isConfirmed(result) && more

      return {
        ...current,
        results: [...current.results, { ...result, tokens: current.plan.tokens }],
        next,
        phase: goOn ? 'ready' : 'stopped'
      }
    })

    play(result.outcome === 'confirmed' ? 'right' : 'nope')
    if (isFinalOutcome(result.outcome)) onDone?.(burnResultOf(result))
  }

  const send = async (item) => {
    const signature = await signAndSend(item.transaction)
    update({ phase: 'confirming', signature })

    const outcome = await waitForOutcome({
      path: STATUS_PATH,
      signature,
      lastValidBlockHeight: flow.plan.lastValidBlockHeight
    })

    finish({ holdings: item.holdings, outcome, signature })
  }

  const burn = async () => {
    if (busy.current || flow.phase !== 'ready') return
    if (isPast(flow.builtAt, QUOTE_LIFETIME_MS)) return refresh()

    const item = flow.plan.transactions[flow.next]
    if (planItemProblem(item, account?.address)) {
      return update({ phase: 'failed', message: NOT_MATCHING })
    }

    busy.current = true
    update({ phase: 'signing' })

    try {
      await send(item)
    } catch (error) {
      const { sent, message } = walletOutcomeOf(error, 'burn')
      const outcome = sent === false ? 'notSent' : 'unknown'

      finish({ holdings: item.holdings, outcome, message })
    } finally {
      busy.current = false
    }
  }

  const tried = flow.results.length > 0
  const canBurn = ['ready', 'signing'].includes(flow.phase) && hasPlan(flow)
  const allDone = isAllDone(flow)
  const stoppedEarly = flow.phase === 'stopped' && !allDone
  const nothingToBurn = flow.phase === 'ready' && remainingOf(flow) === 0
  const moreLeft = hasPlan(flow) && flow.plan.more === true

  return (
    <div className='flex flex-col gap-4'>
      {tried && <LayToRestResults results={flow.results} cards={cards} />}
      {flow.phase === 'preparing' && (
        <Muted pulse>
          Checking each ghost on the server and test-running the burn. With lots of tokens this
          can take a minute or two.
        </Muted>
      )}
      {flow.phase === 'failed' && (
        <>
          <p className='font-bold' style={{ color: 'var(--bad)' }}>{flow.message}</p>
          <CheckAgain onClick={refresh} />
        </>
      )}
      {flow.phase === 'confirming' && (
        <Muted pulse>Sent. Waiting for the network to confirm it…</Muted>
      )}
      {canBurn && (
        <ReadyView
          flow={flow}
          cards={cards}
          expired={expired}
          sure={sure}
          onSure={tick}
          onBurn={burn}
          onRefresh={refresh}
        />
      )}
      {nothingToBurn && (
        <Muted>Nothing here can be burned safely right now. The list above says why.</Muted>
      )}
      {stoppedEarly && (
        <>
          {remainingOf(flow) > 0 && <Muted>{untriedText(flow)}</Muted>}
          <CheckAgain onClick={refresh} />
        </>
      )}
      {allDone && !moreLeft && (
        <p className='font-bold' style={{ color: 'var(--good)' }}>
          All done. Rest well, little ghosts.
        </p>
      )}
      {allDone && (
        <ShareButton card={laidGhostCardOf(flow, cards)} className='self-start' />
      )}
      {allDone && moreLeft && (
        <>
          <p className='font-bold' style={{ color: 'var(--good)' }}>
            This run is done. There are more ghosts left for the next one.
          </p>
          <CheckAgain onClick={refresh} />
        </>
      )}
      <RuleNote />
    </div>
  )
}

const doNothing = () => {}

const holdingsOf = (result) => result.holdings

// After a run, the first ghost laid to rest as a RIP card. The game has no buy price for it.
const laidGhostCardOf = (flow, cards) => {
  const [first] = flow.results.filter(isConfirmed).flatMap(holdingsOf)
  const state = cards.find((card) => card.state.address === first?.mint)?.state
  const pet = state ? sharePetOf(state) : null

  return pet ? { kind: 'ghost', down: null, pet } : null
}

/**
 * The owner's confirm screen with sample data, for the lab: the list to burn, what is left
 * alone and why, the SOL back, the warning, the tick box and the button. The tick box works,
 * the button does nothing, and there is no wallet.
 */
export const LayToRestPreview = ({ plan, cards }) => {
  const [sure, setSure] = useState(false)
  const flow = { phase: 'ready', plan, next: 0 }

  return (
    <div className='flex flex-col gap-4'>
      <ReadyView
        flow={flow}
        cards={cards}
        expired={false}
        sure={sure}
        onSure={setSure}
        onBurn={doNothing}
        onRefresh={doNothing}
      />
      <RuleNote />
    </div>
  )
}

// For visitors, sample ghosts, or before the owner connects: the ghosts, and no way to burn.
const ViewerView = ({ demo, cards, mints, total }) => {
  const isPicked = (card) => mints.includes(card.state.address)
  const shown = mints ? cards.filter(isPicked) : cards
  const partial = !mints && total > shown.length

  return (
    <>
      <p className='text-sm' style={{ color: 'var(--ink-soft)' }}>
        {demo
          ? 'These are sample ghosts, so there is nothing to burn here.'
          : 'Connect this wallet to see which of these can be burned to get their SOL ' +
            'deposits back.'}
      </p>
      {!demo && <WalletPicker />}
      {partial && <Muted>Showing {shown.length} of {total} ghosts.</Muted>}
      <GhostList cards={shown} />
    </>
  )
}

// `onDone(result)` gets every final outcome, once per transaction, see burnResultOf. Only
// 'confirmed' means its ghosts were burned and closed. `cards` may be fewer than the wallet's
// ghosts: the server finds its own list, and `total` is the real count when known.
export const LayToRest = ({ wallet, isOwner, demo, cards, total, mints, onClose, onDone }) => {
  const { account } = useWallet()
  const canBurn = isOwner && !demo && account?.address === wallet

  return (
    <Sheet label='Lay ghosts to rest' onClose={onClose}>
      <div className='flex flex-col gap-4 p-5 pt-6'>
        <h2 className='font-display pr-12 text-2xl font-bold'>Lay to rest</h2>
        {canBurn
          ? <OwnerFlow wallet={wallet} mints={mints} cards={cards} onDone={onDone} />
          : <ViewerView demo={demo} cards={cards} mints={mints} total={total} />}
      </div>
    </Sheet>
  )
}
