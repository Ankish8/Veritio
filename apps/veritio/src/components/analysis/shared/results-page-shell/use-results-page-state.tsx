"use client";

/**
 * useResultsPageState
 *
 * Hook that encapsulates all state management for the results page shell.
 * Handles persisted state, segment restoration, and panel setup.
 */

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/sonner";
import { useSegment } from "@/contexts/segment-context";
import { usePersistedResultsState, useAuthFetch } from "@/hooks";
import { toastApiError } from "@/lib/api/toast-api-error";
import {
  useFloatingActionBar,
  type ActionButton,
} from "@/components/analysis/shared/floating-action-bar/FloatingActionBarContext";
import { StudyInfoPanel } from "@/components/analysis/shared/floating-action-bar/panels/StudyInfoPanel";
import { useStudyMetaStore } from "@/stores/study-meta-store";
import { Info, Sparkles } from "lucide-react";
import { AssistantPanel } from "@/components/analysis/shared/assistant/assistant-panel";
import { useAssistantPendingEvents } from "@/hooks/use-assistant-pending-events";

import type {
  FirstImpressionDisplaySettings,
  TestDisplaySettings,
} from "@veritio/analysis-shared";

type StudyStatus = "draft" | "active" | "paused" | "completed";

export interface UseResultsPageStateOptions {
  studyId: string;
  studyType:
    | "card_sort"
    | "tree_test"
    | "survey"
    | "prototype_test"
    | "first_click"
    | "first_impression"
    | "live_website_test"
    | "ai_interview";
  studyStatus: string;
  /** Overrides the type label in the info panel when study_type alone is ambiguous. */
  studyTypeLabel?: string;
  studyMode?: "open" | "closed" | "hybrid";
  studyDescription: string | null;
  createdAt: string;
  launchedAt: string | null;
  participantCount?: number;
  defaultAnalysisSubTab?: string;
  // First Impression specific settings (deprecated - use testSettings)
  firstImpressionSettings?: FirstImpressionDisplaySettings | null;
  // Unified test settings for all study types
  testSettings?: TestDisplaySettings | null;
  availableMainTabs: readonly string[];
}

export interface ResultsPageStateReturn {
  // Persisted state
  persistedState: {
    activeMainTab: string;
    participantsSubTab: string;
    statusFilter: string;
    analysisSubTab: string;
    selectedTaskId: string | null;
    activeSegmentId: string | null;
  };
  setActiveMainTab: (tab: string) => void;
  setParticipantsSubTab: (tab: "list" | "segments") => void;
  setStatusFilter: (filter: string) => void;
  setAnalysisSubTab: (tab: string) => void;
  setSelectedTaskId: (id: string | null) => void;
  isHydrated: boolean;

  // Navigation
  handleNavigateToSegments: () => void;
}

export function useResultsPageState({
  studyId,
  studyType,
  studyStatus,
  studyTypeLabel,
  studyMode,
  studyDescription,
  createdAt,
  launchedAt,
  participantCount = 0,
  defaultAnalysisSubTab = "cards",
  firstImpressionSettings,
  testSettings,
  availableMainTabs,
}: UseResultsPageStateOptions): ResultsPageStateReturn {
  const router = useRouter();
  const authFetch = useAuthFetch();
  const { applySegment, activeSegmentId, savedSegments } = useSegment();
  const {
    addPageAction,
    removePageAction,
    setActivePanel,
    closePanel,
    activePanel,
  } = useFloatingActionBar();
  const {
    loadFromStudy,
    syncStatus,
    meta,
    studyId: metaStudyId,
  } = useStudyMetaStore();
  useEffect(() => {
    syncStatus(studyId, studyStatus as StudyStatus);
  }, [syncStatus, studyId, studyStatus]);
  // The store keeps the study that was last open in the builder, which can be another one.
  const effectiveStatus =
    metaStudyId === studyId ? meta.status || studyStatus : studyStatus;
  const { pendingCount } = useAssistantPendingEvents(
    activePanel === "ai-assistant",
  );
  const [isChangingStatus, setIsChangingStatus] = useState(false);

  // Persisted UI state
  const {
    state: persistedState,
    setActiveMainTab,
    setParticipantsSubTab,
    setStatusFilter,
    setAnalysisSubTab,
    setSelectedTaskId,
    setActiveSegmentId,
    isHydrated,
  } = usePersistedResultsState(
    studyId,
    { analysisSubTab: defaultAnalysisSubTab },
    availableMainTabs,
    studyType !== "ai_interview",
  );

  // Track initialization
  const hasInitializedRef = useRef(false);
  const hasRestoredSegmentRef = useRef(false);

  // Status change handler for pause/resume/reopen
  const handleStatusChange = useCallback(
    async (newStatus: StudyStatus) => {
      setIsChangingStatus(true);
      try {
        const response = await authFetch(`/api/studies/${studyId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });

        if (!response.ok) {
          // The API says what is in the way, such as a plan limit or gaps in an interview guide
          const { error, requiredPlan } = await response.json().catch(() => ({}));
          toastApiError(
            Object.assign(new Error(error), { requiredPlan }),
            "Failed to update study status",
          );
          return;
        }

        const updatedStudy = await response.json();
        if (updatedStudy?.id) {
          loadFromStudy(updatedStudy);
        }
        // The rest of the page still has the status it was loaded with
        router.replace(window.location.href, { scroll: false });

        const labels: Record<StudyStatus, string> = {
          draft: "moved to draft",
          active:
            newStatus === "active" && effectiveStatus === "paused"
              ? "resumed"
              : "launched",
          paused: "paused",
          completed: "completed",
        };
        toast.success(`Study ${labels[newStatus]}`);
      } catch {
        toast.error("Failed to update study status");
      } finally {
        setIsChangingStatus(false);
      }
    },
    [authFetch, studyId, loadFromStudy, effectiveStatus, router],
  );

  // Memoize panel content
  const studyInfoPanelContent = useMemo(
    () => (
      <StudyInfoPanel
        studyType={studyType}
        studyTypeLabel={studyTypeLabel}
        status={effectiveStatus}
        studyMode={studyMode}
        description={studyDescription}
        createdAt={createdAt}
        launchedAt={launchedAt}
        participantCount={participantCount}
        firstImpressionSettings={firstImpressionSettings}
        testSettings={testSettings}
        onStatusChange={handleStatusChange}
        isChangingStatus={isChangingStatus}
      />
    ),
    [
      studyType,
      studyTypeLabel,
      effectiveStatus,
      studyMode,
      studyDescription,
      createdAt,
      launchedAt,
      participantCount,
      firstImpressionSettings,
      testSettings,
      handleStatusChange,
      isChangingStatus,
    ],
  );

  // Restore persisted segment on page load
  useEffect(() => {
    if (!isHydrated || hasRestoredSegmentRef.current) return;
    if (!persistedState.activeSegmentId) {
      hasRestoredSegmentRef.current = true;
      return;
    }

    const segmentExists = savedSegments.some(
      (s) => s.id === persistedState.activeSegmentId,
    );
    if (segmentExists) {
      applySegment(persistedState.activeSegmentId);
    } else {
      setActiveSegmentId(null);
    }
    hasRestoredSegmentRef.current = true;
  }, [
    isHydrated,
    persistedState.activeSegmentId,
    savedSegments,
    applySegment,
    setActiveSegmentId,
  ]);

  // Persist segment changes
  useEffect(() => {
    if (!isHydrated || !hasRestoredSegmentRef.current) return;
    if (activeSegmentId !== persistedState.activeSegmentId) {
      setActiveSegmentId(activeSegmentId);
    }
  }, [
    activeSegmentId,
    isHydrated,
    persistedState.activeSegmentId,
    setActiveSegmentId,
  ]);

  // Register study info action
  useEffect(() => {
    const studyInfoAction: ActionButton = {
      id: "study-info",
      icon: Info,
      tooltip: "Study Info",
      panelTitle: "Study Info",
      panelContent: studyInfoPanelContent,
      order: 0,
    };

    addPageAction(studyInfoAction);
  }, [studyInfoPanelContent, addPageAction]);

  // Register AI assistant action
  const isPanelOpen = activePanel === "ai-assistant";
  const assistantPanelContent = useMemo(
    () => (
      <AssistantPanel
        studyId={studyId}
        studyType={studyType}
        onClose={() => closePanel()}
        isPanelOpen={isPanelOpen}
      />
    ),
    [studyId, studyType, closePanel, isPanelOpen],
  );

  useEffect(() => {
    const assistantAction: ActionButton = {
      id: "ai-assistant",
      icon: Sparkles,
      tooltip: "Veritio AI",
      panelWidth: 420,
      panelContent: assistantPanelContent,
      hidden: false,
      badge: pendingCount > 0 ? pendingCount : undefined,
    };

    addPageAction(assistantAction);
  }, [assistantPanelContent, addPageAction, pendingCount]);

  // Only when leaving the page: removing an action closes its panel, and their content changes while they are open
  useEffect(
    () => () => {
      removePageAction("study-info");
      removePageAction("ai-assistant");
    },
    [removePageAction],
  );

  // Listen for toast "Open Assistant" action clicks
  useEffect(() => {
    const handleOpenAssistant = () => setActivePanel("ai-assistant");
    document.addEventListener("open-ai-assistant", handleOpenAssistant);
    return () =>
      document.removeEventListener("open-ai-assistant", handleOpenAssistant);
  }, [setActivePanel]);

  // Handle OAuth return flow on initial mount (panels start collapsed by default)
  useEffect(() => {
    if (!hasInitializedRef.current) {
      const oauthPending = sessionStorage.getItem("composio_oauth_pending");
      if (oauthPending) {
        sessionStorage.removeItem("composio_oauth_pending");
        setActivePanel("ai-assistant");
      }
      hasInitializedRef.current = true;
    }
  }, [setActivePanel]);

  // Navigation handler
  const handleNavigateToSegments = () => {
    setParticipantsSubTab("segments");
    setActiveMainTab("participants");
  };

  // Wrap setActiveMainTab to close participant detail panel on tab change
  const handleSetActiveMainTab = useCallback(
    (tab: string) => {
      setActiveMainTab(tab);
      // Close any open participant detail panel when switching main tabs
      closePanel();
    },
    [setActiveMainTab, closePanel],
  );

  return {
    persistedState,
    setActiveMainTab: handleSetActiveMainTab,
    setParticipantsSubTab,
    setStatusFilter,
    setAnalysisSubTab,
    setSelectedTaskId,
    isHydrated,
    handleNavigateToSegments,
  };
}
