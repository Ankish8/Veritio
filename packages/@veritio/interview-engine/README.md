# @veritio/interview-engine

The AI interviewer. Plain TypeScript without UI, database or framework, so text
and voice interviews share the same behaviour.

Code decides what happens next. The AI model only judges one answer and writes
one line, and `check-line.ts` checks that line before anyone hears it.

```ts
import { advance, createModelCall, startInterview } from '@veritio/interview-engine'

let { state, turns } = startInterview(guide, 'text', Date.now())

// Once per answer, skipped question, silence or return:
const step = await advance({ guide, state, turns, event, now: Date.now(), complete })
state = step.state
turns = [...turns, ...step.turns]
```

`state` is plain JSON. Store it with the turns and with a copy of the guide, so
later edits don't change an interview that has started. Refuse a step when
`state.revision` is no longer the stored one.

## While the guide is being written

- `guideDraftSchema` accepts a guide with gaps, so it can be saved at any time.
- `guideProblems(draft)` lists what stops a launch (`error`) and what could be
  better (`warning`): leading or double questions, or too many for the time.
- `readyGuide(draft)` is the guide to interview with, or null while it has gaps.
- `questionMessages(brief)` asks the model for questions about a goal, and
  `readQuestions(content, brief)` keeps the good ones: no leading or double
  questions, the right language, and no more than fit in the time.

## What the model is told

The call that judges an answer gets the goal, the points to cover and the
questions still to come. So it only writes follow-up questions. When someone asks
something back or goes off topic, a second call writes the reply, and that one is
told only what the participant knows too (`replyMessages`): what a model isn't
told, it can't give away. The recap is written without the goal as well, so it
says what they said and not what the team hopes to hear.

"We sell lamps. Are you a real person?" is an answer and a question. The answer
counts, the question gets one short reply (`asideMessages`), and the interview
goes on.

## When they ask about the study

What it is for, why we ask, or what happens with their answers: the interviewer
always says the same line (`passedOn`). Knowing what a study is after changes what
people tell, and an AI can't promise anything about their data. If the model
explains the study anyway, `check-line.ts` takes that sentence out.

## When someone may need help

- **Clear words** about suicide or violence at home end the interview with the
  help message (`signals.ts`), also when the model is down. Only if the model is
  sure that it's a way of speaking ("I want to die, this app is so slow"), the
  interviewer checks in, as described next.
- **Every other answer** also goes to the model with one separate question:
  might this person need help? If so, the interviewer says where to find help
  and asks if they want to go on. While it waits for that, `state.checkingIn` is
  true, so an app can show two buttons: go on (send `skip`) and stop (send `end`).

Only a clear wish to go on continues the interview, with the next question. If
the reply is unclear, the interviewer asks once more and then ends with the help
message. It also ends that way, without asking, when they already want to leave
or the time is nearly up. The painful answer is marked `sensitive`, and the model
never sees it again.

Both questions, "might this person need help?" and "do they want to go on?", go
through `completeSafety` if you pass it to `advance`. So they can keep working
when a study has used up its budget for everything else.

## When the model fails

`advance` waits 8 seconds at most. After that, or when the model's provider
refuses to read an answer, the interview goes on with the next question. It
asks no follow-ups then, because the answer may have been painful. If the
answer has words that may be about suicide or violence, it checks in as above.

## The AI model

Any model with an OpenAI-compatible chat API works.

| Variable | Example |
|---|---|
| `INTERVIEW_AI_BASE_URL` | `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` |
| `INTERVIEW_AI_API_KEY` | |
| `INTERVIEW_AI_MODEL` | `qwen3.8-flash` |

With those set, from this folder:

- `bun run try` interviews you in the terminal. Add `--hi` for Hindi.
- `bun run eval` measures a model: how well it reads answers in English, Hindi
  and a mix of both, how fast it is, and how whole interviews go with simulated
  participants. Run it before changing the model or `prompt.ts`.

Unit tests run with the app's: `cd apps/veritio && bunx vitest run interview-engine`.
