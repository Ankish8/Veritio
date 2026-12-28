"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState, useCallback } from "react";
import { StepTransition, AnimationStyles } from "./css-animations";
import { Bookmark } from "lucide-react";
// PERFORMANCE: Use granular selectors to prevent unnecessary re-renders
import {
  useStudyFlowPlayerStore,
  useCurrentStep,
  useStudyId,
  useResponses,
  useCurrentQuestionIndex,
  useActivityComplete,
  useEarlyEndConfig,
  usePlayerActions,
} from "@/stores/study-flow-player";
import type {
  FlowStep,
  ResponseValue,
  StudyFlowSettings,
  StudyFlowQuestion,
} from "@veritio/study-types/study-flow-types";
import type { BrandingSettings } from "@/components/builders/shared/types";
import type { SurveyRule } from "@/lib/supabase/survey-rules-types";
import {
  clearSavedProgress,
  type SavedProgress,
} from "@/hooks/use-progress-restoration";
import type { InterviewSummary } from "@/lib/ai-interview/types";
import { Button } from "@/components/ui/button";
import { WelcomeStep } from "./steps/welcome-step";
import { AgreementStep } from "./steps/agreement-step";
import { ScreeningStep } from "./steps/screening-step";
import { IdentifierStep } from "./steps/identifier-step";
import { QuestionsStep } from "./steps/questions-step";
import { SurveyQuestionsStep } from "./steps/survey-questions-step";
import { InstructionsStep } from "./steps/instructions-step";
import { ThankYouStep } from "./steps/thank-you-step";
import { RejectionStep } from "./steps/rejection-step";
import { ClosedStep } from "./steps/closed-step";
import { EarlySurveyEndStep } from "./steps/early-survey-end-step";
import { SaveProgressDialog } from "./save-progress-dialog";
import type { PreviewFromTarget } from "@/lib/study-flow/preview-from";
import { safeStorage } from "@/lib/utils/safe-storage";

// LocalStorage key for saving progress
const PROGRESS_KEY_PREFIX = "survey_progress_";

// Study meta data for welcome screen display
interface StudyMeta {
  title: string;
  description: string | null;
  purpose: string | null;
  participantRequirements: string | null;
}

interface StudyFlowPlayerProps {
  studyId: string;
  participantId?: string;
  studyType:
    | "card_sort"
    | "tree_test"
    | "survey"
    | "prototype_test"
    | "first_click"
    | "first_impression"
    | "live_website_test"
    | "ai_interview";
  settings: StudyFlowSettings;
  screeningQuestions: StudyFlowQuestion[];
  preStudyQuestions: StudyFlowQuestion[];
  postStudyQuestions: StudyFlowQuestion[];
  surveyQuestions?: StudyFlowQuestion[]; // For survey study type
  branding?: BrandingSettings | null;
  studyMeta?: StudyMeta | null; // For welcome screen display
  // PERFORMANCE: Pre-loaded survey rules (eliminates client-side API call)
  initialRules?: SurveyRule[];
  onFlowComplete: () => void | boolean | Promise<void | boolean>;
  onScreeningReject: () => void;
  children?: ReactNode; // The activity component (CardSortPlayer or TreeTestPlayer) - not used for survey
  // Save progress props
  studyCode?: string; // Share code for the study (needed for resume URLs)
  sessionToken?: string; // Session token for API calls
  isPreviewMode?: boolean; // Disable save in preview mode
  // Practice round indicator (for first impression studies)
  hasPracticeRound?: boolean;
  /** True when the page served an SSR welcome card — the mounted WelcomeStep
   *  must render without entrance animations so the swap is invisible. */
  welcomePrerendered?: boolean;
  previewFrom?: PreviewFromTarget | null;
  /** Where someone left off before they reloaded the page. */
  restoredProgress?: SavedProgress | null;
  /** For the start screen of an AI interview. */
  interview?: InterviewSummary;
}

// Page transition animations are handled by CSS via StepTransition component

export function StudyFlowPlayer({
  studyId,
  participantId,
  studyType,
  settings,
  screeningQuestions,
  preStudyQuestions,
  postStudyQuestions,
  surveyQuestions,
  branding,
  studyMeta,
  initialRules,
  onFlowComplete,
  onScreeningReject,
  children,
  studyCode,
  sessionToken,
  isPreviewMode = false,
  hasPracticeRound = false,
  welcomePrerendered = false,
  previewFrom = null,
  restoredProgress = null,
  interview,
}: StudyFlowPlayerProps) {
  // PERFORMANCE: Use granular selectors - each only triggers re-renders when its value changes
  const currentStep = useCurrentStep();
  const storedStudyId = useStudyId();
  const responses = useResponses();
  const currentQuestionIndex = useCurrentQuestionIndex();
  const activityComplete = useActivityComplete();
  const earlyEndConfig = useEarlyEndConfig();
  const demographicData = useStudyFlowPlayerStore(
    (s) => s.participantDemographicData,
  );

  // Actions are stable references (don't cause re-renders)
  const { nextStep: _nextStep, getResponsesForSubmission } = usePlayerActions();

  // Initialize still needs direct store access for the initialize function
  const initialize = useStudyFlowPlayerStore((s) => s.initialize);
  const restoreFromSaved = useStudyFlowPlayerStore((s) => s.restoreFromSaved);

  // Save progress dialog state
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);

  // Check if save button should be shown (only during active survey steps)
  // Show in preview mode too so the feature can be tested
  const showSaveButton =
    studyCode &&
    sessionToken &&
    ["survey", "pre_study", "post_study", "screening"].includes(currentStep);

  // Save to localStorage
  const handleSaveToDevice = useCallback(async () => {
    if (!studyCode || !participantId) return;

    // Convert Map to array for JSON serialization
    const responsesArray = Array.from(responses.entries()).map(
      ([questionId, resp]) => ({
        questionId,
        value: resp.value,
      }),
    );

    const progressData = {
      studyId,
      studyType,
      participantId,
      sessionToken,
      currentStep,
      currentQuestionIndex,
      responses: responsesArray,
      demographicData,
      lastSaved: Date.now(),
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
    };

    localStorage.setItem(
      `${PROGRESS_KEY_PREFIX}${studyCode}_${participantId}`,
      JSON.stringify(progressData),
    );
  }, [
    studyId,
    studyType,
    studyCode,
    participantId,
    sessionToken,
    currentStep,
    currentQuestionIndex,
    responses,
    demographicData,
  ]);

  // Get resume link via API (saves progress to server for cross-device resume)
  const handleGetResumeLink = useCallback(async (): Promise<string> => {
    if (!studyCode || !sessionToken) {
      throw new Error("Missing study code or session token");
    }

    // In preview mode, return a mock URL (no real session exists)
    if (isPreviewMode) {
      const baseUrl = window.location.origin;
      return `${baseUrl}/s/${studyCode}?resume=preview-demo-token`;
    }

    // Prepare progress data for server-side storage
    const responsesArray = Array.from(responses.entries()).map(
      ([questionId, resp]) => ({
        questionId,
        value: resp.value,
      }),
    );

    const progressData = {
      currentStep,
      currentQuestionIndex,
      responses: responsesArray,
      demographicData,
    };

    const response = await fetch(`/api/participate/${studyCode}/resume-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionToken, progress: progressData }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || "Failed to generate resume link");
    }

    const data = await response.json();
    return data.data.resumeUrl;
  }, [
    studyCode,
    sessionToken,
    isPreviewMode,
    currentStep,
    currentQuestionIndex,
    responses,
    demographicData,
  ]);

  // Track if we've initialized for this study
  const hasInitialized = useRef(false);
  const initializedStudyId = useRef<string | null>(null);

  // Initialize the player store ONCE per study
  // Using refs prevents re-initialization when props change references
  useEffect(() => {
    // Only initialize if:
    // 1. We haven't initialized yet, OR
    // 2. The study ID changed (different study), OR
    // 3. The store was reset (storedStudyId is null but we thought we initialized)
    const storeWasReset = hasInitialized.current && storedStudyId === null;
    if (
      !hasInitialized.current ||
      initializedStudyId.current !== studyId ||
      storeWasReset
    ) {
      hasInitialized.current = true;
      initializedStudyId.current = studyId;
      initialize({
        studyId,
        participantId: participantId || "",
        studyType,
        settings,
        screeningQuestions,
        preStudyQuestions,
        postStudyQuestions,
        branding,
        surveyQuestions,
        studyMeta,
        initialRules,
        previewFrom,
      });
      // Initializing goes back to the first step, so this has to come after it.
      if (restoredProgress) {
        restoreFromSaved(
          restoredProgress.currentStep as FlowStep,
          restoredProgress.currentQuestionIndex,
          restoredProgress.responses as Array<{
            questionId: string;
            value: ResponseValue;
          }>,
          restoredProgress.demographicData,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyId, storedStudyId, previewFrom]); // Also depend on storedStudyId to detect resets

  // AUTO-SAVE: Automatically save progress to localStorage on every change
  // This ensures participants don't lose progress on refresh
  useEffect(() => {
    // Skip in preview mode - only save for real participants
    if (isPreviewMode) return;

    // Skip if missing required data
    if (!studyCode || !participantId || participantId === "pending") return;

    // Skip if we're on welcome step (nothing to save yet)
    if (currentStep === "welcome") return;

    // Convert Map to array for JSON serialization
    const responsesArray = Array.from(responses.entries()).map(
      ([questionId, resp]) => ({
        questionId,
        value: resp.value,
      }),
    );

    const progressData = {
      studyId,
      studyType,
      participantId,
      sessionToken,
      currentStep,
      currentQuestionIndex,
      responses: responsesArray,
      demographicData,
      lastSaved: Date.now(),
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
    };

    // Save to localStorage
    safeStorage.setItem(
      `${PROGRESS_KEY_PREFIX}${studyCode}_${participantId}`,
      JSON.stringify(progressData),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    studyId,
    studyCode,
    participantId,
    sessionToken,
    currentStep,
    currentQuestionIndex,
    responses,
    demographicData,
  ]);

  // Submit responses when leaving question steps. False means it may still work later.
  const submitResponses = async (): Promise<boolean> => {
    if (isPreviewMode) return true;
    if (!sessionToken) return false;

    const responses = getResponsesForSubmission();
    if (responses.length === 0) return true;

    const body = JSON.stringify({ responses });
    try {
      const { status } = await fetch(`/api/studies/${studyId}/flow-responses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Token": sessionToken,
        },
        body,
        // Goes through even if they close the page. Browsers allow 64 KB for this.
        keepalive: body.length < 20_000,
        signal: AbortSignal.timeout(15_000),
      });
      // What the server turns down once, it turns down again. But while it restarts, every address gives a 404.
      return status < 500 && ![404, 408, 429].includes(status);
    } catch {
      return false;
    }
  };

  const submitWithRetries = async (): Promise<boolean> => {
    for (const pause of [1_000, 3_000]) {
      if (await submitResponses()) return true;
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
    return submitResponses();
  };

  // People count as soon as the activity is over, and some leave right there.
  // The thank-you page sends the answers itself.
  useEffect(() => {
    if (activityComplete && currentStep !== "thank_you")
      void submitWithRetries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityComplete]);

  // Handle flow completion. False when the answers could not be saved.
  const handleFlowComplete = async (): Promise<boolean> => {
    if (studyType === "survey") {
      if ((await onFlowComplete()) === false) {
        if (!(await submitWithRetries())) return false;
        // The server may only have been away for a moment. A refusal stays one.
        await onFlowComplete();
      }
    } else {
      if (!(await submitWithRetries())) return false;
      await onFlowComplete();
    }

    // Also after a refusal, so the next person on this device starts fresh.
    if (studyCode && !isPreviewMode) clearSavedProgress(studyCode);
    return true;
  };

  // Render current step
  const renderStep = () => {
    switch (currentStep) {
      case "welcome":
        return <WelcomeStep key="welcome" prerendered={welcomePrerendered} />;
      case "agreement":
        return <AgreementStep key="agreement" onReject={onScreeningReject} />;
      case "screening":
        return (
          <ScreeningStep
            key="screening"
            onComplete={async () => {
              await submitResponses();
            }}
          />
        );
      case "identifier":
        return <IdentifierStep key="identifier" />;
      case "pre_study":
        return <QuestionsStep key="pre_study" section="pre_study" />;
      case "instructions":
        return (
          <InstructionsStep
            key="instructions"
            studyType={studyType}
            hasPracticeRound={hasPracticeRound}
            interview={interview}
          />
        );
      case "activity":
        // Render the activity component (passed as children) - only for card_sort/tree_test/prototype_test
        // Must be flex flex-col to propagate height to activity players
        return (
          <div key="activity" className="flex-1 flex flex-col min-h-0">
            {children}
          </div>
        );
      case "survey":
        // Survey questionnaire step - the main activity for survey study type
        return <SurveyQuestionsStep key="survey" />;
      case "post_study":
        return <QuestionsStep key="post_study" section="post_study" />;
      case "thank_you":
        // The session can arrive late, after a bad connection at the start. Then it saves again.
        return <ThankYouStep key={`thank_you ${sessionToken}`} onComplete={handleFlowComplete} />;
      case "rejected":
        return <RejectionStep key="rejected" />;
      case "closed":
        return <ClosedStep key="closed" />;
      case "early_end":
        // Early survey termination based on logic rules
        return (
          <EarlySurveyEndStep
            key="early_end"
            config={
              earlyEndConfig || {
                title: "Survey Complete",
                message: "Thank you for your participation.",
              }
            }
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="min-h-dvh flex flex-col text-foreground overflow-x-hidden"
      style={{ backgroundColor: "var(--style-page-bg)" }}
    >
      {/* Save Progress Button - floating in top right during survey steps.
          Collapses to an icon on narrow viewports, where the full-width pill
          overlapped the question card. */}
      {showSaveButton && (
        <div className="fixed top-3 right-3 z-50 sm:top-4 sm:right-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSaveDialogOpen(true)}
            aria-label="Save progress"
            title="Save progress"
            className="bg-background/90 backdrop-blur-sm shadow-sm hover:bg-background focus-visible:border-foreground max-sm:size-8 max-sm:px-0"
          >
            <Bookmark className="h-4 w-4 sm:mr-2" />
            <span className="max-sm:sr-only">Save Progress</span>
          </Button>
        </div>
      )}

      <AnimationStyles />
      <StepTransition
        stepKey={currentStep}
        className="flex-1 flex flex-col min-h-0"
      >
        {renderStep()}
      </StepTransition>

      {/* Save Progress Dialog */}
      {studyCode && (
        <SaveProgressDialog
          open={saveDialogOpen}
          onOpenChange={setSaveDialogOpen}
          onSaveToDevice={handleSaveToDevice}
          onGetResumeLink={handleGetResumeLink}
        />
      )}
    </div>
  );
}

// Re-export for convenience
export { useStudyFlowPlayerStore };
