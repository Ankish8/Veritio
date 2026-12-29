-- ================================================================
-- Migration: Add AI Interview Help
-- Description: Two articles about AI interviews, and the general articles
--              for their tabs. Can run more than once.
-- ================================================================

-- ================================================================
-- 1. AI INTERVIEW ARTICLES
-- ================================================================

-- AI Interview: Writing the guide
INSERT INTO knowledge_articles (title, slug, preview, content, category, tags, contexts, priority)
VALUES (
  'Write a good interview guide',
  'ai-interview-guide',
  'Set a goal, ask about real experiences, and choose how far the AI interviewer follows up.',
  '# Write a good interview guide

The AI interviewer works from your guide: a goal, your questions, and how far to follow up. You write it on the **Interview** tab.

## Goal

Say what you want to find out, and from whom. It decides what is worth a follow-up.

- **Too vague**: "Learn about payments"
- **Better**: "Find out how people with a small shop keep track of who owes them money, and what goes wrong"

## Questions

They are asked word for word, in your order. **Suggest questions** writes some for your goal.

- **Ask about something people really did**: "Tell me about the last bill you paid"
- **Ask one thing at a time**, and don''t hint at the answer you hope for
- **Start easy**, and leave personal topics for later
- **Aim for 5 to 10 questions**. Mark the ones you can do without as **Optional**: they are dropped first when time is short

Write in the interview language. People can answer in English, Hindi or a mix of both.

## Follow-ups

- **None**: moves on after the first answer
- **Light**: one follow-up when an answer is thin
- **Deep**: up to 3, to get to the reasons. Keep it for the questions that matter most

Under **What a good answer covers**, add short points such as "Which app". The AI interviewer asks about what is missing.

## Test

**Try it yourself** opens a test interview. Give short answers, like a busy participant would, and see if the follow-ups get you what you need. Tests don''t show up in your results.',
  'AI Interview',
  ARRAY['questions', 'follow-ups', 'goal'],
  ARRAY['ai-interview.interview-guide', 'ai-interview.details'],
  95
)
ON CONFLICT (slug) DO NOTHING;

-- AI Interview: What participants see
INSERT INTO knowledge_articles (title, slug, preview, content, category, tags, contexts, priority)
VALUES (
  'How the AI interviewer works',
  'how-the-ai-interviewer-works',
  'What participants see, how the AI interviewer asks and follows up, and what you find in your results.',
  '# How the AI interviewer works

Participants have a written conversation with the AI interviewer in their browser, in English or Hindi.

## What participants see

- **Start page**: your own text, then facts you can''t change, such as that an AI interviewer asks the questions and an AI service processes the answers. The interview starts when they choose **I agree, start the interview**
- **Interview**: one question at a time. They can skip a question, stop, or close the page and carry on with the same link in the same browser

They never see your goal or what a good answer covers.

## How it behaves

- Builds its follow-ups on what the person said
- Stays neutral: no praise, no opinions, no hints
- Explains a question that isn''t clear
- Drops optional questions first when time is short
- Sums up what it heard at the end, so people can correct it

It can misread an answer, so read the transcripts before you draw conclusions.

## When someone may need help

If an answer suggests that someone is in danger, the AI interviewer says where to find help and asks if they want to go on. If there is no doubt, it ends the interview with the help message.

Your results mark these interviews with **May need help**. Check them while the study is running, and decide whether to reach out.

## Results

You can read every interview as a transcript, or all answers to one question together. Both are available as spreadsheets.',
  'AI Interview',
  ARRAY['participants', 'transcripts', 'consent', 'safety'],
  ARRAY['ai-interview.interview-guide', 'ai-interview.details', 'ai-interview.study-flow'],
  90
)
ON CONFLICT (slug) DO NOTHING;

-- ================================================================
-- 2. GENERAL ARTICLES
-- ================================================================

-- These list every study type they are for. Contexts are only added, never replaced.

UPDATE knowledge_articles
SET contexts = array_append(contexts, 'ai-interview.details')
WHERE slug IN ('setting-up-study-details', 'launching-your-study', 'previewing-your-study')
AND NOT 'ai-interview.details' = ANY(contexts);

UPDATE knowledge_articles
SET contexts = array_append(contexts, 'ai-interview.interview-guide')
WHERE slug = 'previewing-your-study'
AND NOT 'ai-interview.interview-guide' = ANY(contexts);

UPDATE knowledge_articles
SET contexts = array_append(contexts, 'ai-interview.study-flow')
WHERE slug IN ('customizing-study-flow', 'configuring-welcome-instructions', 'adding-pre-post-study-questions')
AND NOT 'ai-interview.study-flow' = ANY(contexts);

UPDATE knowledge_articles
SET contexts = array_append(contexts, 'ai-interview.study-flow.screening')
WHERE slug = 'creating-screening-questions'
AND NOT 'ai-interview.study-flow.screening' = ANY(contexts);

UPDATE knowledge_articles
SET contexts = array_append(contexts, 'ai-interview.settings')
WHERE slug IN ('configuring-study-settings', 'study-settings-configuration')
AND NOT 'ai-interview.settings' = ANY(contexts);

UPDATE knowledge_articles
SET contexts = array_append(contexts, 'ai-interview.branding')
WHERE slug IN ('customizing-study-branding-guide', 'customizing-study-branding')
AND NOT 'ai-interview.branding' = ANY(contexts);
