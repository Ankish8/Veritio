# Database Schema Reference

Quick reference for Supabase tables. Types: `src/lib/supabase/types.ts`

---

## Entity Relationship Diagram

```
projects
    │
    └──< studies (project_id)
            │
            ├──< cards (study_id)           # Card Sort only
            ├──< categories (study_id)      # Card Sort only (closed/hybrid)
            ├──< tree_nodes (study_id)      # Tree Test only
            │       └──< tree_nodes (parent_id)  # Self-referential
            ├──< tasks (study_id)           # Tree Test only
            │       └──> tree_nodes (correct_node_id)
            ├──< study_flow_questions (study_id)
            ├──< participants (study_id)
            │       ├──< card_sort_responses (participant_id)
            │       ├──< tree_test_responses (participant_id)
            │       ├──< study_flow_responses (participant_id)
            │       └──< participant_analysis_flags (participant_id)
            ├──< interview_guides (study_id)           # AI Interview only (1:1)
            ├──< interview_sessions (study_id)         # AI Interview only
            │       └──< interview_turns (session_id)
            ├──< category_standardizations (study_id)  # Analysis
            └──< pca_analyses (study_id)               # Analysis (1:1) — unused
```

---

## Core Tables

### `projects`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| clerk_user_id | string | Owner |
| name | string | |
| description | string? | |

### `studies`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| project_id | uuid | FK → projects |
| study_type | text | `card_sort`, `tree_test`, `survey`, `prototype_test`, `first_click`, `first_impression`, `live_website_test` or `ai_interview`, checked by `studies_study_type_check` |
| status | enum | `'draft' \| 'active' \| 'paused' \| 'completed'` |
| share_code | string | Unique participant URL code |
| settings | Json | CardSortSettings or TreeTestSettings |
| closing_rule | Json | Auto-close config |
| branding | Json | Logo, colors |

---

## Card Sort Tables

### `cards`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| label | string | Card text |
| description | string? | Optional detail |
| position | number | Sort order |

### `categories`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| label | string | Category name |
| position | number | Sort order |

### `card_sort_responses`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| participant_id | uuid | FK → participants |
| study_id | uuid | FK → studies |
| card_placements | Json | `{ cardId: categoryLabel }` — **labels, not ids** |
| category_assignments | Json? | `{ cardId: categoryId }` — group identity for analysis. NULL before migration `20260729000000` |
| custom_categories | Json? | Open sort created categories, stored as `string[]` of labels |
| total_time_ms | number? | Completion time |
| standardized_placements | Json? | After category standardization. Written but never read |

`card_placements` is keyed by category **label**, so two groups a participant gave
the same name are indistinguishable in it. `category_assignments` carries the real
group identity and is what analysis should group on, falling back to labels for
older rows.

---

## Tree Test Tables

### `tree_nodes`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| parent_id | uuid? | FK → tree_nodes (self-ref) |
| label | string | Node text |
| path | string? | Materialized path |
| position | number | Sort order |

### `tasks`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| question | string | Task description |
| correct_node_id | uuid? | FK → tree_nodes |
| post_task_questions | Json | PostTaskQuestion[] |

### `tree_test_responses`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| participant_id | uuid | FK → participants |
| task_id | uuid | FK → tasks |
| path_taken | string[] | Node IDs visited |
| selected_node_id | uuid? | Final selection |
| is_correct | boolean? | Matches correct_node_id |
| is_direct | boolean? | No backtracking |
| backtrack_count | number | Times went back |

---

## Study Flow Tables

### `study_flow_questions`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| section | enum | `'screening' \| 'pre_study' \| 'post_study'` |
| question_type | enum | See Question Types below |
| question_text | string | |
| is_required | boolean | |
| config | Json | Type-specific config |
| display_logic | Json? | Show/hide conditions |
| branching_logic | Json? | Skip logic |

**Question Types:** `single_line_text`, `multi_line_text`, `radio`, `dropdown`, `checkbox`, `likert`, `nps`, `matrix`, `ranking`

### `study_flow_responses`
| Column | Type | Notes |
|--------|------|-------|
| participant_id | uuid | FK → participants |
| question_id | uuid | FK → study_flow_questions |
| response_value | Json | Answer data |

### `ai_followup_questions`
AI follow-up probes asked after a study-flow question (max 2 per question per participant).
| Column | Type | Notes |
|--------|------|-------|
| study_id | uuid | FK → studies |
| participant_id | uuid | FK → participants |
| parent_question_id | uuid | FK → study_flow_questions |
| question_text | string | The probe shown to the participant |
| trigger_reason | string? | Why it was asked |
| position | smallint | 1 or 2 |
| model_used | string | `mercury-2` or `template` |
| followup_question_type | string | `text` (default), `multiple_choice`, `opinion_scale`, `yes_no` |
| followup_question_config | Json? | Options / scale labels for structured probes |

### `ai_followup_responses`
| Column | Type | Notes |
|--------|------|-------|
| followup_question_id | uuid | FK → ai_followup_questions (unique with participant_id) |
| participant_id | uuid | FK → participants |
| study_id | uuid | FK → studies |
| response_value | Json | `{ text }`, `{ optionId }`, `{ value }`, or `{ skipped: true }` |
| response_time_ms | int? | Time from probe shown to answer |

---

## AI Interview Tables

Row level security is on without policies, so only the service role can read these. Rows are written
through the functions `start_interview` and `record_interview_step`, which save a step and its lines
together. How it all works: [AI_INTERVIEWS.md](./AI_INTERVIEWS.md).

### `interview_guides`
| Column | Type | Notes |
|--------|------|-------|
| study_id | uuid | PK, FK → studies |
| guide | Json | `GuideDraft` from `@veritio/interview-engine`. Can be unfinished |
| finished_guide | Json? | The last version without gaps. This is what participants get |

### `interview_sessions`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| participant_id | uuid? | FK → participants, one interview each. Either this or `tested_by` is set |
| tested_by | text? | The team member who tried it out. Never part of the results |
| channel | text | `text` or `voice` (not in use yet) |
| status | text | `active`, `paused` or `ended` |
| end_reason | text? | `completed`, `time_up`, `participant` or `distress` |
| guide | Json | The guide as it was when the interview started |
| state | Json | Where the interview is. Belongs to the engine |
| revision | int | Goes up with every step, so the same step can't be saved twice |
| active_ms | int | Time spent in the interview, without breaks |
| consent_version, consented_at | text?, timestamptz? | Which start page they agreed to, and when |
| details | Json | Demographics and the duplicate check, kept until the interview ends |
| model, input_tokens, output_tokens | text?, int, int | What it used |
| started_at, last_activity_at | timestamptz | |
| ended_at | timestamptz? | |

### `interview_turns`
| Column | Type | Notes |
|--------|------|-------|
| session_id | uuid | FK → interview_sessions |
| study_id | uuid | FK → studies |
| position | int | The order in which it was said, unique per session |
| role | text | `interviewer` or `participant` |
| kind | text | `question`, `follow_up`, `answer`, ... See `TurnKind` in the engine |
| question_id | text? | The question in the guide it belongs to |
| text | text | |
| at_ms | int | Time spent in the interview when it was said |

---

## Participant Tables

### `participants`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| study_id | uuid | FK → studies |
| session_token | string | Browser session |
| status | enum | `'in_progress' \| 'completed' \| 'abandoned'` |
| identifier_type | enum? | `'anonymous' \| 'email' \| 'custom'` |
| identifier_value | string? | Email or custom ID |
| screening_result | enum? | `'passed' \| 'rejected'` |
| url_tags | Json | UTM params etc |

### `participant_analysis_flags`
| Column | Type | Notes |
|--------|------|-------|
| participant_id | uuid | FK → participants |
| flag_type | enum | `'all_one_group' \| 'each_own_group' \| 'no_movement' \| 'too_fast' \| 'too_slow'` |
| is_excluded | boolean | Exclude from analysis |

---

## Analysis Tables

### `category_standardizations`
Maps open-sort participant categories to standardized names.

| Column | Type | Notes |
|--------|------|-------|
| study_id | uuid | FK → studies |
| standardized_name | string | Merged category name |
| original_names | string[] | Participant category names |
| agreement_score | number? | Percentage agreement |

### `pca_analyses`
**Unused.** Created as a cache for Participant-Centric Analysis results, but no
application code reads or writes it. PCA is computed client-side, because the
threshold is interactive and segment/exclusion filtering happens in the browser,
so a single cached row per study would miss on nearly every view. Left in place
rather than dropped; do not build on it without reworking the shape.

| Column | Type | Notes |
|--------|------|-------|
| study_id | uuid | FK → studies (unique) |
| top_ias | Json | Top information architecture |
| support_ratios | Json | Card support data |
| response_count | number | Responses included |

---

## Common JSON Structures

### CardSortSettings
```typescript
{
  mode: 'open' | 'closed' | 'hybrid'
  randomizeCards: boolean
  randomizeCategories: boolean
  allowSkip: boolean
  showProgress: boolean
  cardLimit?: number
  maxCategories?: number
}
```

### TreeTestSettings
```typescript
{
  randomizeTasks: boolean
  showBreadcrumbs: boolean
  allowBack: boolean
  showTaskProgress: boolean
  allowSkipTasks: boolean
  dontRandomizeFirstTask: boolean
  answerButtonText: string
}
```

---

## Type Imports

```typescript
// Row types (read)
import { Project, Study, Card, Participant } from '@/lib/supabase/types'

// Insert types (create)
import { StudyInsert, CardInsert } from '@/lib/supabase/types'

// Update types (patch)
import { StudyUpdate } from '@/lib/supabase/types'

// Settings types
import { CardSortSettings, TreeTestSettings } from '@/lib/supabase/types'
```
