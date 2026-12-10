// Free play: treats, bond levels and looks, guesses, daily goals, the gift, things for the
// habitat, the welcome back card, the school and the day flame. Everything the screens need
// comes from here. The rules are in docs/SPEC.md 3.6 (play) and 3.7 (school). Rewards follow
// thinking: a gm, a need answered or a meal gives no treat and no bond.
//
// The questions read the pets' numbers, so pass the full PetStates, not only the fields below.
//
// const game = useGame(scope, pets)
//
//   scope   wallet address, 'demo' or 'tokens' (the same scope as useLivePets)
//   pets    the live PetStates on screen: live.map(stateOf). The rules read address, symbol,
//           mood, the 24h move, stage, isStablecoin, conditions (asleep) and the price, so a
//           guess saves the price and settles on the move since, and the welcome back card can
//           say what changed. Mints alone are not enough for that.
//           Symbols in game lines go through maskName (format.js). A copycat or a stuck bag
//           (cantSellOf in habitat/copycats.js) never asks to play.
//
// game = {
//   ready: boolean               false on the server and until the books load: show no numbers
//   treats: number               the wallet's treats
//   goals: { learn, care, guess: boolean, done: 0 to 3 }   learn: a lesson, a practice, or a
//                                quiz with 2 or more right. care: a pet's question or its
//                                check-up question answered, right or wrong
//   next: { kind, mint, key, line } | null   the one best thing to do now (game/next.js).
//                                kind, first match wins: 'collect' (a settled guess, or
//                                key 'jar' for the treat jar), 'petQuiz' (the care goal),
//                                'plan' (mint: the player's first Beat the plan round ever:
//                                "Beat the plan: 30 seconds."), 'lesson' or 'practice' for
//                                the day's news while the learn goal waits (key: the lesson,
//                                mint: the pet in the news: a pet whose pools are draining
//                                sends to Pools, a 24h move of -8% or less to Dips, +25% or
//                                more to Chasing; only an open lesson not done, or a done one
//                                with stars left and no practice today: "MRKT's pools are
//                                draining. Today: Pools.", "FALL fell 12% in a day.
//                                Practice: Dips."; about: the same mint, pass it on as
//                                lesson(key, 0, wallet, { about }) or practice(...); the
//                                draining pools cue waits while that pet's checkup.open; a
//                                cue is only taken when the lesson's teacher is that pet, so
//                                the round opens on the pet the line names),
//                                'lesson' (key: the lesson),
//                                'quiz' (while today's quiz pays), 'weekTest' (the week test
//                                is open: "Week 1 test: 8 questions, treats for every
//                                grade."; open it with weekTest()), 'practice' (key: the
//                                lesson to practice, once no lesson is open and the quiz is
//                                played or not offered, until one practice round is done
//                                today, paid or not: "Practice: Mood. Stars come from coming
//                                back: day 2 of 3."), 'treat' (only a look the treats in hand
//                                reach: "Give MOON 3 more treats for its next look.", and
//                                only until the first treat given today, read from the pets'
//                                treatDay and treatsToday; then treats wait in the pet's
//                                sheet), 'guess'
//                                (the pet guessed longest ago, never the same pet two days
//                                running while another can be guessed),
//                                'plan' (once a round was ever played: today's one round,
//                                until today.plan, "Beat the plan. You 4, the plan 3."),
//                                'thing' (key: the cheapest thing not owned, once the treats
//                                buy it, "Saving for the treehouse: 144 of 300 treats.", never
//                                a nag to buy; at most once in 3 days: tapping it calls seeShop(),
//                                and a buy counts too), 'daily' (key: today's daily month
//                                number, once the three goals are done, until daily.done:
//                                "Today's month: the same month for everyone." The first fun
//                                step after the goals once all lessons are done (after the week
//                                test, practice and one check-up), else after the ladder; open
//                                the daily month round), 'ladder'
//                                (key: the first open month not cleared, of the first Beat the
//                                plan ladder, else of the second (months 7 to 12), once a day:
//                                "New month: Month 3 of the ladder." on
//                                the day it opens, then "Month 3 of the ladder is still
//                                open.", by number only; tapping it calls seeLadder(), then
//                                Next moves on), 'checkup'
//                                (mint: a playable pet whose checkup.open: "MRKT wants a
//                                check-up."; open its sheet's check-up), 'walk' (a bonus once
//                                the three goals are done). The order: after the day's lesson
//                                one check-up, then the fun steps (guess, plan, ladder, walk),
//                                then the other check-ups, the treat and the shop, so two
//                                chores never come in a row while a fun step is open.
//                                'lesson' again (key: an open
//                                lesson not done, after the learn goal: "Goals done. Bonus:
//                                the Dips lesson." once the goals are done), 'share' (only
//                                once the three goals are done, on at most one day in 3,
//                                never two days running: something new worth showing a
//                                friend. key: its id, card: the share card without the pet,
//                                { kind: 'badge', badge } | { kind: 'month', month } |
//                                { kind: 'weekTest', week, right, of }; add the pet
//                                (sharePetOf) and open the share sheet. line: "New badge:
//                                Week of flame. Show a friend?", "You cleared month 3 of the
//                                ladder. Show a friend?", "Week 2 test: 6 of 8 right. Show a
//                                friend?". Call seeShare() once the sheet is opened or closed:
//                                no more share steps today. laterStep() puts it off like any
//                                step), 'done' (its line
//                                says what waits tomorrow; never while a check-up or an open
//                                lesson waits).
//                                line: "Next lesson: Average price. Up to 3 treats."
//   tomorrow: [{ kind, mint, line }]   kind 'unit' (a unit opens), 'guess' (a guess settles),
//                                'jar' (it opens, or "2 goals to go: the jar opens
//                                tomorrow."), 'meal' (a planned meal is due), 'thing' ("12
//                                more treats: a campfire."; never a paused plan)
//   meals: {                     the meal plans of the pets on screen (the meal plan replaced
//                                the practice plan: pretend in the sample and for a wallet
//                                only looked at, real with a connected wallet)
//     due: string[]              mints with a planned meal due now. Food only asks then.
//                                Never a ghost or a pet that can't eat
//     plans: { [mint]: { amountUsd, every, pretend, due, paused, pausedLine, nextAt, streak,
//              meals, averagePriceUsd, priceUsd, buys: [{ at, price, coins, usd }], spent,
//              coins, average, plainAverage, priceNow, worthNow, changePercent, lines,
//              lookBacks: [{ meals, line }], line } }
//                                paused: true on a ghost or a pet whose appetite is 'none'
//                                (SOL, USDC, a stablecoin, an egg): its plan is kept, but due
//                                is false, nextAt null and no meal is ever asked for. A ghost
//                                also gets priceNow and worthNow null and pausedLine:
//                                "Paused: MRKT stopped trading, so there is nothing to buy,
//                                and the coins it ate can't be sold." A pet that can't eat
//                                keeps its price, and pausedLine is its appetite reason:
//                                "Paused: SOL is never bought here." (null when not paused),
//                                also last in lines.
//                                streak: planned meals in a row, fed or skipped while sick;
//                                a missed meal (a day away) or a skip while well breaks it.
//                                lines: "Pretend: $3 bought 8 coins. Average price: $0.375.",
//                                on a pretend plan "Pretend meals pay what a real buy would:
//                                the 0.3% pool fee, and a bit more in small pools. So each
//                                one buys a little above the price at that moment.", the
//                                plain average when every meal spent the same, "Worth
//                                $3.20 now (+6.7%)." (the coins times the price as both
//                                print, so it matches them). Money as mealUsdText (pet/mealLines):
//                                "$27", "$31.32". lookBacks: from 7 meals on, one row over
//                                every meal so far: "9 meals in: prices ran from $0.5843 to
//                                $0.7425."
//                                line: "Plan average before fees: $0.0172. Price now: $0.018."
//   }
//   planAsk: { mint, pretend: true, line } | null   after the Plans lesson, while the wallet
//                                has no meal plan: "Try a pretend meal plan on me?"
//                                The healthiest pet asks, never a ghost, an egg, a stablecoin,
//                                a coin that likely can't be sold or one that does not eat
//                                (appetite none, like SOL).
//   things: {                    things for the habitat, bought with treats, or won
//     owned: string[]            keys in the order bought or won: 'sundial' is won by clearing
//                                all six months of the second ladder, 'mailbox' by postcards
//                                from 10 friends, never in the shop
//     shop: [{ key, name, price, owned, canBuy }]   cheapest first: ball 8, flowers 12,
//                                puddle 15, mushrooms 18, tree 22, swing 28, campfire 35,
//                                tent 45, slide 55, rainbow 100, treehouse 300, fountain 400,
//                                balloon 500 (Hot-air balloon)
//     next: { key, name, a, price, toGo } | null   the cheapest not owned. a: "a campfire"
//     saving: { key, name, price, have, reached } | null   what the treats save up for: the
//                                cheapest not owned they do not reach yet (reached false), or
//                                the dearest left once they reach them all (reached true)
//   }
//   badges: [{ key, name, group, how, did, earned, progress, card }]   every badge in shelf
//                                order (share/badges.js badgesOf). Once earned, kept for good.
//                                Badges pay nothing. card: { kind: 'badge', badge: key }
//   newBadges: [the same rows]   badges earned and not announced yet, in the order earned:
//                                show each once ("New badge: Week of flame"), then call
//                                seeBadges()
//   visitor: { code, from, pet, name, treats, seenAt, leavesAt } | null   a friend's pet
//                                visiting (share/friends.js visitViewOf), shown for 24 hours
//                                from when it first showed (the sample's clock in the sample),
//                                on the first tick after it came. `treats` is what it really
//                                paid: 3 at most once a UTC day, whatever the number of links,
//                                else 0 (say "It brought you" only when above 0). Never the
//                                player's own pet. The hook takes
//                                share/friends.js VISIT_KEY on each visit and clears it.
//   friends: { count, stamp, scarf, mailbox, next, line }   the friends whose postcard came
//                                back, once each, never the player's own id (POSTCARDS_KEY is
//                                taken and cleared like VISIT_KEY). stamp: from 1 friend (draw
//                                StampIcon month='postcard'), scarf: from 3 (the look
//                                'scarf', wearable on every pet like 'calendarHat'), mailbox:
//                                from 10 (things.owned). next: { at, reward, name, toGo } |
//                                null. line: "2 postcards. 1 more for the friendship scarf."
//   askingPet: string|null       the mint of the one pet whose question is asked for today:
//                                Next's 'petQuiz' step names it, and the "Quiz me?" bubble
//                                goes on it only (pets[mint].quiz.asking). Picked by the UTC
//                                day among the playable pets with a question open, the same all
//                                day until it is answered. Null when none has one, and once
//                                today's care goal is done (Next says "All done" then, so no
//                                bubble may ask for more)
//   petQuizPay: { bond, perDay, paidToday, line }   what a right pet answer pays: "A right
//                                answer gives +2 bond, 5 times a day. 3 left today."
//   greetedToday: boolean        gm was said today
//   calls: { right, total, line }   the wallet's settled guesses: show "Right 3 of 8". line:
//                                from 3 guesses settled since guesses were on the move,
//                                "All pets: Right 3 of 8. Always saying flat: 4 of 8. Nobody
//                                knows tomorrow.", else null. A pet's own calls line starts
//                                with its name: "POND: Right 0 of 4. ..."
//   sample: null | {             null for a real wallet. The sample habitat's own clock:
//     day: number                1 at the start, one more for every "Next day", and one more
//                                the first time the sample is opened on a new real UTC day
//                                (however many days went by, so nothing is skipped)
//     now: number                the sample's time (Unix ms): one sample day after the one it
//                                showed last, at the real time of day
//     nextDay()                  moves the sample on 24 hours. Rebuild the sample pets with
//                                demoHabitat(day) (useSampleDay(scope) gives the day)
//   }
//   flame: {                     the day flame: days with at least one goal done, never resets
//     days: number
//     litToday: boolean
//     next: number|null          the next milestone (3, 7, 14, 30, 60, 100), null after 100
//   }
//   school: {
//     path: [{ unit, title, open, locked, done, look, lessons: [{ key, title, open, done,
//              perfect, stars }] }]   units 1 and 2 both on day 1 (unit 2 opens the moment
//                                unit 1 is done), then one unit a day: a unit opens on the
//                                UTC day after the one before is done. locked: null,
//                                'previous' (the unit before is not done) or 'tomorrow'.
//                                Lessons inside an open unit in any order. stars 0 to 3:
//                                done on 1, 3 and 10 different UTC days
//     rank: { name, done, next: { name, at } | null }   Rookie 0, Helper 3, Keeper 6,
//                                Ranger 9, Expert 12, Master 15, Legend 18, Sage 21 lessons
//                                done
//     doneKeys: string[]         finished lessons, in path order
//     quiz: { open, doneToday, line, paysToday, answers }   one quiz a UTC day. open once a
//                                lesson is done and until today's quiz is finished; then open
//                                false, doneToday true and line "Done today. New quiz
//                                tomorrow." (show it in place of the quiz; the quiz rules
//                                refuse another with reason doneToday). It never asks what
//                                today's lessons or practice asked word for word.
//                                answers: [{ id, right }] given today, so a reload goes on
//                                with the same quiz (answerQuiz)
//     practice: { key, title, stars, of, days, needDays, nextStar, paysToday, doneToday,
//                                line } | null
//                                the finished lesson whose next star a round brings soonest,
//                                then the one played longest ago; never yesterday's while
//                                another is done (school/path.js practicePickOf). stars of
//                                `of` (3).
//                                days: its day count once a round today is played; needDays:
//                                the days the next star needs (null with all stars). nextStar:
//                                { star, needDays, days, inDays, playedToday, line } | null,
//                                when the next star can come: "A round today earns star 2." or
//                                "Star 3 comes on the 10th day you play this lesson. Play today
//                                and it can come in 6 days." (school/path.js nextStarOf)
//                                paysToday: no practice round has paid today. doneToday: a
//                                round was played today. line: "Practice: Mood. Stars come
//                                from coming back: day 2 of 3." or "Practice: Mood. All 3
//                                stars."
//     planOpen: boolean          always true: "Beat the plan" is open from the first second
//     planAskOpen: boolean       the Plans lesson is done: the pretend meal plan can be offered
//                                (planAsk), and its "Or try a pretend meal plan" links
//     planRecord: { you, plan, rounds, best, worst, line }   the lifetime score. best and
//                                worst are the player's rounds against the plan, (planPaid -
//                                paid) / planPaid: 0.061 is 6.1% better, -0.088 8.8% worse.
//                                null before the first round. line: from 6 rounds, what the
//                                record means (recordLineOf in plan/words.js), else null
//     ladder: { rows, open, cleared, of, started, day }   the month ladder of Beat the plan
//                                (plan/ladder.js) on the game's day: rows from ladderRowsOf
//                                ([{ key, number, title, open, cleared, note, reward }], the
//                                title "Month 3" until cleared), open: how many months are open,
//                                cleared: how many are cleared, of: 6, started: a round counted,
//                                day: the game's UTC day number (the sample's on its clock)
//     ladderTwo: { rows, open, cleared, of, started, day }   the second ladder, months 7 to 12
//                                (plan.ladderTwo, rows from ladderTwoRowsOf), the same shape;
//                                started the day the first ladder is all cleared
//     looks: string[]            school looks every pet can wear: chefHat, gradCap,
//                                detective, captain, nightcap, hardHat, wizardHat, one per
//                                finished unit. Units: 1 Buying well, 2 Read your pet, 3 Can
//                                you get out?, 4 Selling well, 5 Staying calm, 6 Costs and
//                                traps, 7 The long game
//     weekTest: { open, week, questions, taken, best, record }   the week test
//                                (school/weekTest.js): open every 7 days of play (a day with
//                                a goal done), the first on the day the week in review first
//                                shows; it waits until taken and never stacks. week: its
//                                number, questions: 8, taken: how many were taken, best:
//                                { right, of } | null, record: "Week tests: 2 taken, best 7 of
//                                8." or null before the first
//     week: the week in review (below) | null, to open from the school path any day
//   }
//   daily: {                     the daily month (daily/game.js): the same real month for
//                                everyone each day, name hidden, played as a Beat the plan round
//     open: boolean              true from day 1 (2026-12-01) on. It goes by the real UTC day
//                                in every scope: the sample's skipped days never bring a new
//                                month or a number that is not out for everyone yet
//     number: number|null        today's daily month number, null before day 1
//     day: string|null           its day, 'YYYY-MM-DD'. Load the month with
//                                bundledDailyOf(number) from '@/app/lib/daily' (60 bundled,
//                                works offline and in the sample), else GET /api/daily?day=
//     done: boolean              today's month counted
//     result: { number, day, paid, planPaid, fed, winner, spend } | null   today's counted
//                                round: winner 'you' | 'plan' | null (a tie), spend PlanRun's
//                                [{ day, usd }] for a share card
//     record: { you, plan, ties, played }   every counted daily month
//     streak: number             days played; a missed day never takes any away
//     line: string               "Daily months played: 4. A missed day never takes any away."
//   }
//   week: null | {               the week in review (game/week.js), once the wallet has 7 days
//                                of play (days with a goal done, game book playDays), else
//                                null. The last 7 UTC days, today in:
//     from: string, to: string   'YYYY-MM-DD'
//     playDays: number           days of the 7 with a goal done (only opening the app is not
//                                play)
//     test: { week, open }       the week test due (weekTestDueOf); while open, the last line
//                                leads into it: "Your week 1 test is ready: 8 questions on what
//                                you learned."
//     guesses: { right, total, flat, random } | null   settled guesses counted (collected)
//                                this week, what always saying flat got, and what random picks
//                                get (total / 3, rounded). null when none
//     plan: { you, plan, rounds } | null               Beat the plan rounds and who won
//     rounds: { passed, notPassed, newLessons } | null lesson and practice rounds, and the
//                                lessons passed for the first time
//     meals: { fed, skipped } | null   meals in the meal book this week, pretend ones in
//     daily: { played, you, plan, ties } | null   daily months counted this week: "Daily
//                                months: 3 played. You won 1, the plan won 2, 0 ties. Who wins
//                                a month is mostly luck."
//     testTaken: { week, right, of } | null   the week test taken this week: "Week 1 test: 6
//                                of 8 right first time."
//     postcards: { count } | null   friends whose postcard first came back this week:
//                                "Postcards from friends: 2."
//     lines: string[]            "You played on 6 of the last 7 days.", then one line a part
//                                that is not null: "Guesses: 4 right of 9. Always saying flat
//                                got 3, and random picks get about 3.", "Beat the plan: 5
//                                rounds. You won 3, the plan won 2.", "Lessons and practice: 4
//                                rounds passed, 1 not passed. 2 new lessons done.", "Meals: 6
//                                fed, 1 skipped."
//     lesson: { key, line, lessonKey }   one lesson from the numbers (WEEK_WORDS.lessons):
//                                nearRandom, aboveRandom, belowRandom (from 6 guesses, against
//                                random picks), planRounds (3+ rounds), meals (3+ fed),
//                                shortWeek. lessonKey: the school lesson to open
//                                (WEEK_LESSON_KEYS): 'plans' for the first four, 'dips' for
//                                meals, 'swings' for shortWeek
//   }
//   gift: {
//     packed: boolean            all three goals were done and the gift waits
//     opensAt: number|null       Unix ms, the start of the next UTC day after packing
//     ready: boolean             packed and opensAt has passed: openGift() works
//     treats: number             what the packed gift holds: JAR_TREATS (5), every time
//   }
//   welcome: null | {            the welcome back card, until closeWelcome()
//     since: number              Unix ms of the last visit
//     news: [{ mint, symbol, kind, line }]   up to 3, most important first, what changed since
//                                the player last saw the pet (saved as lastVisit.seen: { [mint]:
//                                { health, stage, asleep, troubles } }). kind 'ghost' ("MRKT
//                                stopped trading. It is a ghost now."), 'worse' ("SUNNY feels
//                                worse than last time.", health down 15+ or a new thin, packing
//                                or stuck; never names it), 'hatched' ("PCAT hatched from its
//                                egg."), 'awake' ("SNOOZE woke up."), 'better' ("DRIP feels
//                                better than last time."). Pays nothing
//     moods: [{ mint, from, to }]                   up to 3, biggest mood change first, of
//                                the pets with no news
//     guesses: [{ mint, choice, outcome, move, right, treats, at, line }]
//                                settled guesses to collect, see `result` below
//     gift: { treats } | null    a gift ready to open
//     week: the week in review (`week` above) | null   once per 7 days: closeWelcome() marks
//                                it seen (game book weekSeenDay)
//     quiet: boolean             true after a day or more away with nothing to tell: no news,
//                                moods, guesses or gift. line: "All quiet while you were away."
//     line: string|null          the quiet card's line, null otherwise
//   }
//   pets: {
//     [mint]: {
//       bond: number
//       level: { level, name, into, need, nextLook }   need is null at level 10. nextLook
//                                is this pet's own: each pet unlocks the same 9 looks in its
//                                own order (`ladder` below)
//       ladder: string[]         the 9 bond looks in this pet's unlock order: seeded by the
//                                mint, with its saved first look (game book firstLook) moved
//                                to the front, so no two of the first 9 pets share a level 2
//                                look. Use it, not lookLadderOf(mint), to draw the ladder
//       looks: string[]          looks it can wear: bond looks in its unlock order, then the
//                                school looks. lookLevelOf(look, mint) says the level that
//                                unlocks a look for this pet
//       wear: string|null        a look key, 'none' (bare) or null (what its kind wears).
//                                Pass it straight to <Pet wear />
//       daysTogether: number   days with any care or play; DAYS_TOGETHER_LINE (pet/care) says
//                                what counts
//       treatsToday: number      treats it ate today
//       treatsLeft: number       how many more it takes today (0 for ghosts and eggs)
//       canTreat: boolean        it takes one and the wallet has one
//       treatStop: string|null   why it takes no more: "Full of treats today. More
//                                tomorrow.", "Still an egg. Treats once it hatches.",
//                                "Ghosts don't eat treats."
//       guess: { choice, at, price, band, resolvesAt } | null   an open guess. price: the
//                                price at the guess (null when none was known). band: the
//                                guess band saved with it, the one it settles on
//       result: { choice, outcome, move, band, since, right, treats, at, line } | null
//                                settled, waiting for collect. move: whole percent from the
//                                price at the guess to the price when it settled (since
//                                'guess'), or the 24h move for a guess saved without a price
//                                (since 'day'); outcome: what it counts as ('up', 'flat',
//                                'down') on the guess's band (7 for a guess saved before
//                                bands). line: "You said up. POND fell 14% since your guess.
//                                Down: 4% or more down." (since 'day': "in the last 24 hours")
//       guessBand: { band, usual, line, rule }   this pet's guess band: about two thirds of
//                                its usual 24h move (usual, whole percent, null when not
//                                known), at least 1, else 7. line: "POND usually moves about
//                                6% a day. Flat: under 4% either way." or "POND's usual day
//                                is not known yet. Flat: under 7% either way." rule: the
//                                rule under the buttons with this band ("Up means it rises 4%
//                                or more ..."). Show line and rule in place of GUESS_PAY_LINE
//       canGuess: boolean
//       guessStop: string|null   why it takes no guess now, null when it can: "Asleep: too
//                                few trades to move its price. No guesses until it wakes
//                                up.", "Pegged to $1, so there is nothing to guess.", "Guessed
//                                today. More tomorrow." and more (GUESS_STOPS in rules.js)
//       calls: { right, total, line }   this pet's settled guesses, line as the wallet's,
//                                starting with the pet's name
//       walkPays: boolean        a walk now would pay treats
//       planPays: boolean        a plan round now would pay treats
//       hasMonth: boolean        a Beat the plan month can be played on it: false for a
//                                stablecoin or staking token (backed), a coin with no pool
//       backed: boolean          backing 'stablecoin' or 'staking' (lightPet.js isBackedPet):
//                                never offered by the plan or ladder picker, planPays false
//       bestWalk: { streak, treats } | null   the longest crumb streak, the most treats
//       luckyPatToday: boolean   today's lucky pat bond is used up
//       quiz: { open, asking, paysBond } open: the pet has a question of its own today and
//                                has not asked it yet. No two pets ask the same kind on one
//                                day, and a kind answered right (quiz or pet) rests 7 days
//                                while others are left. asking: this is askingPet, the one pet that
//                                shows the "Quiz me?" bubble. paysBond: a right answer would
//                                give +2 bond
//       checkup: { open }        open: the pet is one of today's check-ups (at most 3 a day,
//                                school/petQuiz.js checkupPicksOf: worst health first, then
//                                checked longest ago; a pet checked yesterday waits a day
//                                unless its health fell) and today's is not answered yet. Draw
//                                one "Check me?" bubble for every pet with open true: they
//                                are exactly the header's check-ups (lookCountOf). While open
//                                the habitat names no trouble: its bubble says
//                                checkupBubbleOf's line ("I feel off. Check me?")
//       levelUp: { from, to, look, lookWorn, line } | null   a level reached that the screen
//                                has not shown: show it, then seeLevelUp(mint). lookWorn: the
//                                look goes on by itself when seen; false: offer it ("Put it
//                                on?"). line: "Level 4 reached! The bond bar starts again for
//                                level 5.", for the bond card next to "Bond 0 / 20".
//     }
//   }
//
//   Actions. Each returns what changed, so the screen can animate it, or
//   { ok: false, reason } when it is not allowed (nothing changes then).
//
//   A change that reaches a level carries { levelBefore, levelAfter, look, lookWorn } (the
//   pet answers in school/petQuiz.js too). look: the look this pet's new level unlocks, or
//   null. lookWorn true: it went on by itself, because the pet wore nothing the player picked
//   (what its kind wears, a unit look the school put on in an older save, or an earlier level
//   look put on this way). lookWorn false with a look: the pet wears a look the player
//   picked, so the level up offers the new one ("Put it on?"); a yes calls wear(mint, look).
//
//   greet(mint)          { ok, treats: 0, bond: 0, ... }   answers the pet's gm need (use
//                        it instead of the care answer for gm). No treat, no bond, not a goal
//   giveTreat(mint, count?)
//                        { ok, treats: -given, given, bond, levelBefore, levelAfter, look }
//                        gives up to `count` (1 by default), as many as the wallet has and
//                        the pet still takes today. reasons: noTreats, cannotEat (ghost,
//                        egg), full (5 today). treatStop says why in words
//   buyThing(key)        { ok, treats: -price, key }   reasons: unknown, owned, noTreats
//   seeShop()            { ok }   call it when the 'thing' Next step is tapped: the shop step
//                        leads Next at most once in 3 days, bought or not (book
//                        shopSeenDay; buyThing sets it too)
//   luckyPat(mint)       { ok, treats: 0, bond: 1, levelBefore, levelAfter, look }
//                        call it on every 10th pat of a combo; only the first each day counts
//   finishWalk(mint, { treats, streak, crumbs, total })
//                        { ok, treats, paid, bond, levelBefore, levelAfter, look, best,
//                        newBest, giftPacked: false, milestone: null }. The walk is a
//                        bonus, not a goal. A paid walk (the pet's first today, within 2
//                        paid plays a day) pays exactly the treats grabbed (0 to 5), and
//                        gives the pet 2 bond only when a treat was grabbed
//   answerWalk(mint, { right })
//                        { ok, treats: 0 | 1 }   the walk's end question ("Where would $1
//                        have bought the most coins?"). Pays WALK_ANSWER_TREATS (1) when
//                        right, this pet's walk paid today and no walk answer paid for it
//                        today (saved as walkAnswerDay). Not a paid play, no bond, not a
//                        goal. reasons: unknown
//   guess(mint, choice)  choice 'up', 'flat' or 'down' (GUESS_CHOICES); ask GUESS_QUESTION,
//                        show GUESS_WORDS on the buttons, guessPayWords(guessPayOf()) ("Pays
//                        2"), and the pet's guessBand.line and guessBand.rule (GUESS_PAY_LINE
//                        and GUESS_BUCKETS_LINE say the 7% band only). Costs nothing:
//                        { ok, giftPacked, milestone }. Saves the price at the guess and
//                        settles on the move from it to the price at the first visit 20
//                        hours or more on: up from +band, down from -band, flat in between
//                        (guessOutcomeOf(move, band)). The band is the pet's guessBand,
//                        saved with the guess. Its usual move comes from the sample's own
//                        past days (useGame passes usualMove), or for a wallet from the
//                        moves the visits saw (game book moves, one a UTC day, the last 14,
//                        from 3 days on); 7 (GUESS_LINE_PERCENT) until then. A guess saved
//                        without a price settles on the 24h move. Right pays
//                        GUESS_TREATS.right (2), wrong nothing. canGuess needs the pet's 24h
//                        move known, and no guesses on asleep coins, stablecoins, eggs or
//                        ghosts (guessStop says why).
//                        reasons: badChoice, cannotGuess
//   collectGuess(mint)   { ok, treats, right }   counts the guess in both calls
//   collectAll()         { ok, treats, right, collected }   every settled guess at once: the
//                        treats in all, how many were right, how many. reason:
//                        nothingToCollect
//   GUESS_LINE (from '@/app/lib/words') goes under the three guess buttons
//   openGift()           { ok, treats }
//   wear(mint, key)      key: a look in pets[mint].looks, 'none' or null. { ok, wear }
//   seeLevelUp(mint)     { ok, level, look, lookWorn }   marks pets[mint].levelUp as shown;
//                        its look goes on by itself on the same rule as above
//   closeWelcome()       { ok, treats, right, collected }   also collects every settled
//                        guess (as collectAll, 0 of each when none), so no result waits on
//                        a pet after the card is closed
//
//   lesson(key, round?, { ghosts, coins, pen }?, { about }?)
//                        about: the mint of the pet in the day's news (next.about). It
//                        teaches the idea card when it fits the lesson's teacher rule, else
//                        the first question after the idea one is about it when one fits.
//                        for the Ghosts idea: ghosts, every ghost the wallet holds
//                        (habitat.ghostsTotal), and coins, every coin it holds ("86 of
//                        this wallet's 106 coins are ghosts, like X."). pen: habitat.pen,
//                        its first copycat ends the New coins idea ("This wallet's pen
//                        holds SOL: it uses SOL's name at another address, so it is not
//                        the real SOL."), its first bag bigger than its pools the Slippage
//                        one. An idea is one sentence of at most 18 words, then its number.
//                        Builds a lesson from the pets now: { key, unit, title, teacher, idea,
//                        questions }. Build it once when the lesson starts and keep it, the
//                        numbers move with every refresh. Same pets, same UTC day, same
//                        lesson. round is the replay that day (0, 1, 2...): a replay asks new
//                        questions before it repeats any. teacher: { mint, name, example }
//                        The first question is an idea question with no sum and no slider,
//                        and a round asks at most 2 sums, never two of one kind. Each
//                        question carries sum: its kind ('average', 'cap'...) or null.
//                        lessonOf and practiceLessonOf take a 6th argument { asked, missed,
//                        seenLately } (from the school): a maker answered right in the last 7
//                        days waits while others are left, a practice asks no maker about the
//                        same pet as the day before while others are left, and its `about`. The
//                        hook also adds checkupOpen: the mints whose pets[mint].checkup.open
//                        (openCheckupsOf in game/view.js), and passes the same to quiz()
//                        and petQuiz(), so no round gives a check-up's answer away.
//   practice(key, round?, { ghosts, coins, pen }?, { about }?)
//                        a practice round of a finished lesson, the shape of lesson(): other
//                        numbers than the day's lesson where it can, the harder kinds first
//                        (a guess or a sum, then a pick, then true or false), within the same
//                        2 sums
//   quiz(round?)         today's quiz: { day, questions }, 3 questions from finished lessons.
//                        Makers due again come first with again: true (at most one): a
//                        missed one from the next day, until it is answered right. Then
//                        makers not answered right in the last 7 days; one answered right
//                        lately only fills a quiz that would be short without it. Never
//                        one maker twice nor two sums of one kind, from different
//                        lessons where it can. Never a question the player saw word for
//                        word in the last 14 days (school.seenLately): it comes with
//                        another coin or other numbers, or not at all.
//                        The hook keeps the quiz as dealt (school.quizProgress with no
//                        answers yet, dealQuizIn in school/rules.js), so it comes back the
//                        same after a reload, before the first answer too
//   weekTest()           the open week test, or null: { week, day, questions, stopsAtMiss:
//                        false }. Up to 8 questions in lesson question shape, at least one
//                        from each unit with a finished lesson, the ones missed that week
//                        first (again: true), none seen word for word in the last 14 days,
//                        no maker twice. Ask all 8: a miss never stops it (stopsAtMiss
//                        false); count the right first tries
//   finishWeekTest({ right, of, missed })
//                        { ok, week, right, of, grade, title, line, treats, giftPacked,
//                        milestone }. grade 'top' (8 of 8, 6 treats), 'strong' (6 or 7 of 8,
//                        4), 'getting' (4 or 5, 2), 'again' (under 4, 1); title "Full
//                        marks", "Strong week", "Getting there", "Worth a second look";
//                        line "7 of 8 right first time. A strong week." It is the day's
//                        learn goal and is kept in school.weekTests. The hook adds the asked
//                        ids and what the test showed. reasons: closed, result
//   answerQuiz({ id, right })
//                        saves one quiz answer as it is given (school.quizProgress, the hook
//                        adds the quiz's ids), so a reload goes on with the same quiz.
//                        reasons: noLessons, badAnswer
//   petQuiz(mint)        the one question the pet asks about itself today, or null (eggs
//                        and ghosts never ask). While the pet has a check-up question today,
//                        its question never says what the check-up says nor prints its
//                        health number. It is always about that pet and names no other but the
//                        opener's. Before any lesson is done, only pets whose face tells
//                        them apart from another pet's ask, and they ask "Who had the
//                        better day, me or GLUM? Read our faces." (the opener,
//                        FIRST_PET_QUESTION 'mood.betterDay', a pick of the two). Mostly a
//                        choice or true or false, a worked-out guess some days and only
//                        from a finished lesson. One due again comes first (again: true).
//                        Never a maker answered in today's quiz, nor one from a lesson
//                        finished today. prompt is in the pet's own voice where the maker
//                        has one. The same all UTC day. Show it when pets[mint].quiz.open
//   checkupQuiz(mint)    the question a pet that wants a check-up asks, a kind a day:
//                        kind 'problem' ("Which of these is my problem?"), 'notProblem'
//                        ("Which of these is NOT my problem?"), 'healthUp' ("Which of these
//                        numbers would have to change for my health to go up?") or
//                        'sellToday' ("If you sold me today, which of these would get in the
//                        way?") or 'mostCost' ("Which of these costs me the most health?",
//                        with two or more rows that cost health and one clearly the most);
//                        id 'checkup.<kind>'. options [{ key, text, note }] three of
//                        its check-up rows with their values. A flagged answer is the
//                        costliest row that fits; the fine rows offered are the ones closest
//                        to their own warning line. No note is a verdict in words
//                        ("Nothing unusual" rows are left out), and no row whose meaning
//                        flips on this coin (a mint or freeze "Yes" marked good). The why
//                        starts with the answer row's reason. hideVerdicts: true, so until
//                        it is answered show no verdict colour or word for these rows, the
//                        check-up behind it included; verdicts: [{ key, verdict }] to show
//                        after. Null when its rows fit no kind. checkupBubbleOf({ pet, care,
//                        day }) in school/petQuiz gives the trouble bubble's words until it
//                        is answered ("I feel off. Check me?"), else null
//
//   A question: { id, lesson, type, prompt, voice, clue, why, fact, pet, hidePet, again?,
//   retry }. retry: the question to ask after a miss, a variant of it (the same maker about
//   other pets or other numbers, another own coin before an example pet, else its options in
//   another order). Lessons never ask the number the idea card just showed, and no two
//   questions of a lesson or quiz show the same pet with the number that answers the other.
//   plus, by type,
//     pick     options: [{ mint, name, example, note }], answer: a mint. note is a short
//              line with a number to reason from ("$1.2K traded in 40 trades"), or null when
//              the pets' looks carry the answer
//     choice   options: [{ key, text }], answer: an option key
//     truth    answer: true or false
//     guess    range: { min, max, step, unit, start }, answer: number, within: number.
//              start: where the slider starts, never within `within` of the answer.
//              within is never under 3 of the slider's about 150 positions.
//              unit: '%' or '' (a score is not a percent)
//   clue: one short line under the prompt with the numbers a guess is worked out from, or
//   null. Show it whenever it is there. voice: the prompt in the pet's own words, or null.
//   again: true on a question the player missed before.
//   hidePet: true only when the prompt gives the number and asks for the look (Mood "face"),
//   or one pet's look makes a true or false pointless (asleep): draw the pets once answered.
//   Otherwise draw them: reading the pet is the skill.
//   pet is the pet the question is about ({ mint, name, example }) or null. isRightAnswer
//   checks a response. example: true marks a sample pet standing in for a missing one.
//
//   finishLesson(key, { mistakes, missed, right?, stopped? })
//                        call it once every question was answered right: bring the wrong
//                        ones back until they are. mistakes: wrong answers on the way,
//                        missed: the ids answered wrong at least once (first tries wrong).
//                        A round that ends at the third wrong answer (a retry's counts) calls
//                        it then, with stopped: true and right: the first tries right so
//                        far. The hook
//                        adds the round's ids (asked), only the ones asked before a stop.
//                        { ok, passed, right, of, stopped, line, treats, first, perfect,
//                        starsBefore, stars, star, nextStar, rankBefore, rankAfter,
//                        unitDone, look, wearPick, pretendPlanOpened, giftPacked, milestone }
//                        passed: at most 2 wrong answers, retries included (PASS_MISSES_MOST,
//                        `mistakes`). right and
//                        of count first tries ("3 of 6"), null when the round's size is not
//                        known. A round that did not pass pays nothing and counts for
//                        nothing: the lesson is not done, no star day, no unit, no rank, not
//                        the learn goal; line says it ("Not yet. 3 of 6 right. Try
//                        again?", or after a stop "Not yet. You had 3 wrong answers, so the
//                        round stopped. Try again?"), null when passed. A stopped round
//                        never passes. Play it again at once with round + 1.
//                        A passed first finish pays 3 with no mistakes, 2 with 1 or 2, 1 with
//                        more. star: { stars, of, treats, line } when stars 2 or 3 just
//                        landed (pays STAR_TREATS, 2): "New star for Average price: 2 of 3.",
//                        else null. nextStar: when the next star can come, as in
//                        school.practice ("Star 2 comes on the 3rd day you play this lesson,
//                        so tomorrow at the soonest."), null with every star or when the
//                        round did not pass. pretendPlanOpened: the Plans lesson's first
//                        finish opens the pretend meal plan ask (planAsk).
//                        unitDone is the unit number just finished, look its school look,
//                        now unlocked for every pet and worn by none. wearPick: { look,
//                        mints } | null, the pets that can wear it first (no eggs, no ghosts,
//                        no coins that likely can't sell): ask "Who wears it?" and call
//                        wear(mint, look) for the one picked.
//                        reasons: unknown, locked
//   finishPractice(key, { mistakes, missed, right?, stopped? })
//                        { ok, passed, right, of, stopped, line, treats, paid, unpaid,
//                        unpaidLine, learned, starsBefore, stars, star, nextStar, giftPacked,
//                        milestone }   call it once every question was answered right, or
//                        at a stop, as finishLesson, with the same pass mark. A
//                        passed round is the day's learn goal (learned: true), and a new UTC
//                        day counts towards the stars. A perfect round pays 1, once a day
//                        (paid); a new star adds 2 (star, as finishLesson). unpaid: why a
//                        passed round paid no treat of its own, 'today' or 'mistakes', null
//                        when it paid; unpaidLine says the rule ("Practice pays 1 treat once
//                        a day, and today's is already paid." / "Practice pays 1 treat only
//                        for a round with no wrong answers."). A passed round,
//                        paid or not, sets school.practicedDay, so Next drops practice. One
//                        that did not pass pays nothing, learned: false, no star day, and
//                        Next keeps offering it.
//                        reasons: unknown, notDone
//   finishQuiz({ right, missed })
//                        { ok, treats, learned, giftPacked, milestone }   the first quiz of
//                        the day pays 1 per right answer, 3 at most. learned: 2 or more
//                        right, the day's learn goal. The hook adds the asked ids. Clears
//                        today's saved answers.
//                        reason: noLessons
//   finishPlan(mint, { paid, planPaid, fed })
//                        { ok, treats, paid, unpaid, won, fed, counted,
//                        record: { you, plan, rounds } }. counted false when nothing was fed
//                        by hand (fed 0): no treat, no score, today's round still to play.
//                        The first counted round opens month 1 of the ladder
//                        fed: dollars fed by hand, 0 to 10. paid in the result is whether
//                        it paid a treat: 1 when at least 3 dollars were fed by hand, win
//                        or lose, on the pet's first round of the day, within the 2 paid
//                        plays a day shared with walks. unpaid: why it did not, 'fed'
//                        (under 3 fed by hand), 'pet' (this pet's round paid today), 'day'
//                        (no paid plays left), else null. unpaidLineOf(unpaid) says it.
//                        Open from the start; a counted round sets today.plan, so Next
//                        drops it. reasons: locked, backed (a stablecoin or staking token)
//   finishLadder(mint, key, { paid, planPaid, fed })
//                        { ok, treats: 0, cleared, firstClear, allCleared, look, thing, line }
//                        a month of either ladder played (key from school.ladder.rows or
//                        school.ladderTwo.rows, open). cleared: a dollar was fed by hand.
//                        firstClear: its stamp is new. allCleared: all six of that ladder now.
//                        First ladder: look 'calendarHat' (wearable on every pet), and the
//                        second ladder opens Month 7 the same day. Second ladder: thing
//                        'sundial', owned at once and shown in the habitat (things.owned).
//                        line: ladderClearLineOf ("Month 1 is already cleared." on a
//                        replay). No treat, no score, no paid play. reasons: unknown, locked
//                        (not open yet), result (no prices), backed (a stablecoin or staking
//                        token)
//   seeLadder()          { ok }   call it when the 'ladder' Next step is tapped
//   finishDaily({ number, day, result })
//                        { ok, counted, treats, winner, unpaid, record: { you, plan, ties,
//                        played }, streak }   number and day from the /api/daily answer,
//                        result PlanRun's as it is ({ paid, planPaid, fed, spend }). Today's
//                        month, first round with a dollar fed by hand: counted, 1 treat
//                        whoever won. Else counted false, treats 0, unpaid 'fed' (nothing
//                        fed by hand), 'past' (an older month) or 'done' (already counted
//                        today). reasons: unknown, notYet, result
//   seeBadges()          { ok }   the new badges were shown: newBadges empties
//   countRested(result)  { ok, rested }   pass each LayToRest onDone result (burnResultOf):
//                        only a confirmed one counts, each closed ghost once, each signature
//                        once. Feeds the 'Rest in peace' badge. reasons: notConfirmed, counted
//   seeShare(id?)        { ok }   the 'share' Next step's sheet was opened or closed: no more
//                        share steps today and that item is not offered again. id defaults
//                        to the key of the step Next shows
//   answerPetQuiz(mint, { right })
//                        { ok, right, bond, levelBefore, levelAfter, look, giftPacked,
//                        milestone }   marks the pet asked today and the day's care goal.
//                        Right: +2 bond, at most 5 a day across the wallet. The answer
//                        moves the question through the review lists. The hook adds the
//                        question id. reasons: asked, unknown, quiet (an egg or a ghost)
//   answerCheckup(mint, { right })
//                        { ok, right, bond, levelBefore, levelAfter, look, giftPacked,
//                        milestone }   answers the check-up need either way and is the
//                        day's care goal. Right: +3 bond. The hook adds the row and the kind
//                        of the question, so the pet's next check-up asks about another row
//                        while one has something to say, and a question answered right
//                        (same kind and row) does not come back for 14 days; one answered
//                        wrong can. reasons: answered, unknown
//
//   `look` in a result is the look just unlocked (show the reveal), or null.
//   `giftPacked` is true when the action finished today's third goal.
//   `milestone` is a flame count just reached (3, 7, 14, 30, 60, 100), or null.
// }

export { useGame, useSampleDay } from '@/app/lib/game/useGame'
export { demoStartOf } from '@/app/lib/game/demo'
export {
  BARE,
  FRIEND_LOOK,
  LEVEL_NAMES,
  LEVEL_STARTS,
  LOOKS,
  MAX_LEVEL,
  levelOf,
  lookLadderOf,
  lookLevelOf
} from '@/app/lib/game/levels'

export { FEELINGS, GUESS_CHOICES } from '@/app/lib/game/book'
export {
  FLAME_MILESTONES,
  GIFT_CYCLE,
  GOALS,
  JAR_TREATS,
  GUESS_BUCKETS_LINE,
  GUESS_LINE_PERCENT,
  GUESS_PAYS,
  GUESS_PAY_LINE,
  GUESS_TREATS,
  PAID_PLAYS_PER_DAY,
  PAID_WALKS_PER_DAY,
  TREATS_PER_PET_PER_DAY,
  WALK_ANSWER_TREATS,
  WALK_BOND,
  WALK_FINISH_BOND,
  WALK_GRAB_BOND,
  WALK_TREATS,
  guessMoveOf,
  guessOutcomeOf,
  guessPayLineOf,
  guessPayOf,
  guessSettleOf,
  walkTreatsFor
} from '@/app/lib/game/rules'

export {
  FEELING_WORDS,
  GUESS_QUESTION,
  GUESS_WORDS,
  guessPayWords
} from '@/app/lib/words'

export {
  LESSON_KEYS,
  QUESTIONS_PER_LESSON,
  QUIZ_QUESTIONS,
  guessResultOf,
  isRightAnswer,
  lessonOf,
  questionKindOf,
  quizOf
} from '@/app/lib/school/lessons'

export { RANKS, STAR_DAYS, UNIT_LOOKS } from '@/app/lib/school/path'
export {
  ASKED_REST_DAYS,
  FEW_MISTAKES,
  LESSON_TREATS,
  PLAN_FED_TO_PAY,
  PLAN_TREATS,
  PRACTICE_TREATS,
  QUIZ_GOAL_RIGHT,
  QUIZ_TREATS,
  STAR_TREATS
} from '@/app/lib/school/rules'

export {
  CHECKUP_BOND,
  FIRST_PET_QUESTION,
  PET_QUIZ_BOND,
  PET_QUIZ_BONDS_PER_DAY
} from '@/app/lib/school/petQuiz'

export { MAILBOX, SUNDIAL, THINGS, WON_THINGS } from '@/app/lib/game/things'
export { FRIEND_REWARDS, VISIT_STAYS_MS } from '@/app/lib/game/social'
export { SHARE_EVERY_DAYS } from '@/app/lib/game/next'
export { cantSellOf } from '@/app/lib/habitat/copycats'

export { WELCOME_AFTER_MS } from '@/app/lib/game/visit'
export { WELCOME_QUIET_LINE } from '@/app/lib/game/words'
