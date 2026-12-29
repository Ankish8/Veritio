# AI interviews

An AI interview (`ai_interview`) is a study type. A researcher writes an interview guide and shares a
link, and an AI interviewer holds a written interview with each participant. It asks every question
word for word and follows up when an answer is thin. The team reads every transcript.

Nobody sees this study type until you let them in, because every interview costs money at your AI
provider. See [Set it up](#set-it-up).

## From guide to results

| Step | What happens |
| --- | --- |
| Create | "AI Interview" is in the create menu for everyone who was let in. The description they type there becomes the first version of the goal. |
| Write the guide | The builder has an Interview tab: the goal, the language (English or Hindi), the length (10 to 45 minutes) and up to 30 questions. AI can suggest questions for the goal. The guide is saved while it is being written, so it can be unfinished. |
| Try it | The preview holds a real interview. It never counts as a result. |
| Launch | Needs a finished guide, also when a paused study is resumed. `guideProblems` says what is missing, and only its errors stop a launch. |
| Take part | The instructions step is the start page. It says that people chat with an AI interviewer, that their answers are saved and processed by an AI service, and that they can skip a question or stop. Its button is their consent, so this step can't be switched off. |
| Read the results | The answers to each question, every interview with its transcript, the participants, and downloads. As in every study, only participants who finished are counted. Whoever finishes after the plan's limit for responses is shown as "Finished, not counted". |

Each question has its wording, up to six points that a good answer covers, how far to follow up (not
at all, once, or up to three times), and optionally an image or a link to look at. Optional questions
are dropped first when time is short.

**A live study stays editable**, like every other study. The builder saves while someone types, so a
new version first counts for participants when it has no gaps and nobody has changed it for a minute.
Until then people start with the version before it (`interview_guides.finished_guide`): a half-written
question shuts nobody out, and nobody is asked one. A launch doesn't wait for that minute. An
interview that has started keeps the version it started with. The builder, the preview and tries by
the team always use the latest version.

## How an answer is handled

1. The browser sends the answer with the `revision` from the last reply.
2. `advance()` in `@veritio/interview-engine` decides what happens next. The AI model only judges
   this one answer and writes one line. Code checks that line before anyone sees it, keeps the
   time, and picks the next question.
3. `record_interview_step` saves the new state and the new lines together, and only if nobody else
   saved a step first. A double click or a second tab can't take the same step twice.
4. The reply holds only the lines the browser doesn't have yet.
5. The last step also marks the participant as completed, so closing the tab right after it loses
   nothing. If that fails, the hourly job for abandoned participants does it later
   (`completeLeftovers`).

One step waits 8 seconds for the model at most. If the model is slow, down or refuses to read an
answer, the interview goes on with the next question.

People can take a break and come back within 7 days. After more than 10 minutes the interviewer
welcomes them back and repeats the question. Once the interview is over, opening it again shows only the
goodbye or the help message, so the next person at a shared computer can't read what was said.

**When someone may need help**, the interviewer says where to find it and asks if they want to go on,
or ends the interview with the help message. The rules are in the
[engine's README](../packages/@veritio/interview-engine/README.md). In the results such an interview
is marked "May need help", even if the person left before the end.

## What stays private

- The goal, what a good answer covers, and questions that were not asked yet never reach a
  participant's browser. The guide has its own table because a study's `settings` do reach it, and
  `services/ai-interview/view.ts` builds what participants get field by field.
- A study's description, purpose and requirements often say what the team hopes to learn. For an
  interview they only leave the server when the welcome page shows them, and the link preview
  follows the same rule (`lib/ai-interview/private-notes.ts`).
- The AI model needs the goal to judge an answer, but not to reply when someone asks something back.
  Another call does that, and it is told only what the participant knows too.
- The interviewer never explains the study. When someone asks what it is about, why it asks, or what
  happens with their answers, it says that it can't answer that here and that the research team will
  see the question. It also makes no promises about their data.
- Public results pages show numbers only: no answers, transcripts, goal or guide.
- Realtime streams have no authorization, so answers and results never go into a stream payload.
- Row level security is on without any policy. Only the backend's service role can read the tables.
- Your AI provider receives the goal, the questions and the answers. Pick one that may see them.

## Set it up

### 1. Add an AI model

Any provider with an OpenAI-compatible chat API works. The backend needs all three settings, and a
restart after you change them.

| Setting | What it is |
| --- | --- |
| `INTERVIEW_AI_BASE_URL` | The address up to and including the version, for example `https://ai.example.com/v1` |
| `INTERVIEW_AI_API_KEY` | Your key |
| `INTERVIEW_AI_MODEL` | The name of the model |

Without them, interviews still work, but the interviewer asks no follow-ups and the builder can't
suggest questions.

Measure a model before you use it: `bun run eval` in `packages/@veritio/interview-engine` checks how
well it reads answers in both languages and how fast it is.

### 2. Let someone in

The feature flag `ai_interview` holds the list. It starts switched off.

1. Open `/admin/feature-flags` as the superadmin (`SUPERADMIN_USER_ID`).
2. Next to "AI Interview", choose **Change**, then **Only these people** (email addresses or user
   ids) or **Only these workspaces**, and save.
3. Switch the flag on.

Or in the database:

```sql
UPDATE feature_flags
SET enabled = true, scope = 'user', scope_ids = ARRAY['someone@example.com']
WHERE key = 'ai_interview';
```

It can take a minute until every server knows. People see the study type after they reload the page.
If your server can't send email, nobody checks addresses at sign-up, so list user ids instead.

The account of the study's **owner** counts, also when a colleague tries or duplicates the interview.
If you take someone off the list, their team still sees their interviews and results, but nobody new
can take part: participants see the study as paused.

## Limits

Every interview costs money, so each of these has a limit (`middlewares/rate-limit/config.ts`):

| What | Limit |
| --- | --- |
| New interviews from one address | 200 an hour |
| New interviews in one study | 500 a day |
| Answers and button presses in one interview | 40 a minute |
| The same step, sent again | 5 a minute |
| What the AI model reads and writes for one study | 25 million tokens a day, then 5 million more for safety |
| Tries by one team member | 50 a day |
| Suggested questions for one team member | 30 requests an hour |

An interview usually takes 25,000 to 100,000 tokens, the most in Hindi. When a study has used up its
25 million, its interviews go on without follow-ups: every question is still asked. The model is then
only used to notice when someone may need help. That is a short request for each answer, and it has 5
million tokens a day of its own.

An answer can have up to 5,000 characters, and everything people tell about themselves before the
interview up to 20,000.

A launched study always closes by itself: after 100 participants or 30 days, unless its Settings say
something else. Whoever wants to reopen one that reached a limit is told which.

If the study has a password, the server asks for it again when someone joins, so nobody can start
interviews without it.

## Tables

The columns are in [DATABASE.md](./DATABASE.md#ai-interview-tables).

| Table | What is in it |
| --- | --- |
| `interview_guides` | One guide per study |
| `interview_sessions` | One row per interview: its state, a copy of the guide as it was at the start, consent, and the tokens it used |
| `interview_turns` | The transcript, one row per line |

Deleting a study or a participant deletes their interviews too.

## Endpoints

The dashboard and the player use these. They reply with `{ data }`, or with `{ error, code }`.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `GET /api/studies/:studyId/interview-guide` | Viewer | The guide, and `hasModel`: whether an AI model is set up |
| `PUT /api/studies/:studyId/interview-guide` | Editor | Saves `{ guide }`, also an unfinished one |
| `POST /api/studies/:studyId/interview-guide/draft` | Editor | Suggests questions for `{ goal, language, minutes }`. Saves nothing |
| `POST /api/studies/:studyId/interview-tests` | Viewer | Starts a try |
| `POST /api/studies/:studyId/interview-tests/:interviewId/steps` | The same person | Takes one step in it |
| `POST /api/participate/:shareCode/interview` | Participant | Starts the interview (201), or carries on with it (200) |
| `POST /api/participate/:shareCode/interview/steps` | Participant | Takes one step |
| `GET /api/participate/:shareCode` | Anyone | The study. For interviews it adds `interview: { minutes, language, ready }` |

A step is `{ revision, seen, event }`. `seen` is the number of lines the browser already has, and
`event` is `{ type: 'answer', text }`, `skip`, `repeat` or `end`. Participants also send their
`sessionToken`. If the reply says `applied: false`, another step came first and this one was not
taken.

| Code | Status | Meaning |
| --- | --- | --- |
| `not_available` | 403 | The study takes nobody new right now, or its owner may not use AI interviews |
| `not_ready` | 409 | The guide is not finished, or the study has reached its close date or number of participants |
| `too_many` | 429 | A limit was reached |
| `no_session` | 401 | The participant's session is not valid for this study |
| `not_found` | 404 | There is no such interview |
| `not_saved` | 503 | The step could not be saved. Send it again |
| `no_model` | 503 | The AI model could not suggest questions |

## REST API, MCP server and assistant

- **The REST API and the MCP server** read everything: the guide (content type `interview_guide`),
  the results and the participants. They can also launch and duplicate an interview. A launch with an
  unfinished guide is refused, even with `override_validation`. They can't create an interview or
  change its guide yet, and say so in one sentence.
- **The assistant in the dashboard** answers questions about the results and helps with the study
  flow around the interview. It can't create an interview or write its guide. It is never given the
  goal or what a good answer covers.

The MCP server and the assistant get everything participants wrote marked as untrusted text, as
described in [MCP.md](./MCP.md#participant-text-is-untrusted). So does the REST API, except for names,
IDs and link tags, because programs match on those.

## Where the code is

Paths are inside `apps/veritio/src/`.

| Part | Where |
| --- | --- |
| The interviewer: guide format, rules, prompts, checks | `packages/@veritio/interview-engine` |
| Starting, steps, access, limits | `services/ai-interview/` |
| Endpoints | `steps/api/ai-interviews/`, `steps/api/participate/interview/` |
| Types that are safe for browsers | `lib/ai-interview/types.ts` |
| Builder | `components/builders/ai-interview/`, `stores/study-builder/ai-interview-builder.ts` |
| Player | `components/players/ai-interview/` |
| Results | `services/results/ai-interview*.ts`, `components/analysis/ai-interview/` |
| Help articles | The table `knowledge_articles`. `withoutInterviewArticles` in `services/knowledge-service.ts` hides them from people who can't use interviews |
| What the assistant, REST API and MCP server may do | `services/assistant/interview-setup.ts`, `services/assistant/interview-results.ts` |

## Test it without a real model

**Unit tests** never call a model: `cd apps/veritio && bunx vitest run interview`.

**In the terminal**, `bun run try` in `packages/@veritio/interview-engine` interviews you. Without the
three settings you see what happens when the model is down.

**In the app**, use a pretend model. Save this as `pretend-model.ts`, run it with
`bun pretend-model.ts`, and start the backend with `INTERVIEW_AI_BASE_URL=http://localhost:4010/v1`,
any key and any model name. It follows up on answers with fewer than eight words.

```ts
Bun.serve({
  port: 4010,
  async fetch(request) {
    const { messages } = await request.json()
    const answer = messages.at(-1).content.split('Latest answer: ')[1] ?? ''
    const isShort = answer.split(' ').length < 8
    const reply = {
      status: isShort ? 'partial' : 'complete',
      line: isShort ? 'What happened next?' : '',
      needs_help: false,
      wish: 'go_on',
      recap: 'You told me how you do it today.',
      questions: [{ ask: 'Tell me about the last time you did this.', covers: ['What they did'], probing: 'deep' }],
    }
    return Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })
  },
})
```

## What it can't do yet

- Hold spoken interviews. The engine and the tables already know a `voice` channel.
- Record the screen, camera or microphone.
- Interview people in other languages than English and Hindi.
- Write an insights report or a PDF report. Answers and transcripts can be downloaded as CSV files.
- Create an interview or change its guide outside of the builder.
