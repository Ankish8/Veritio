"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { FolderKanban, FlaskConical, Play, Users } from "lucide-react";
import { useDashboardStats } from "@/hooks/use-dashboard-stats";
import { useWorkspaceInitialization } from "@/hooks/use-workspace-initialization";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useUserPreferences } from "@/hooks";
import { formatDisplayName } from "@/lib/user/display-name";
import { WelcomeBanner } from "@veritio/dashboard-common/welcome-banner";
import { StatsRow } from "@veritio/dashboard-common/stats-row";
import {
  RecentStudiesTable,
  type RecentStudy as DashboardRecentStudy,
} from "@veritio/dashboard-common/recent-studies-table";
import { StudyTypeSection } from "@/components/dashboard/study-type-section";
import { WorkspaceInitializing } from "@/components/dashboard/workspace-initializing";
import { NewStudyDropdown } from "@/components/dashboard/new-study-dropdown";
import { CreateStudyWithProjectDialog } from "@/components/dashboard/create-study-with-project-dialog";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  getStudyTypeDisplay,
  useVisibleUseCases,
} from "@/lib/plugins/study-type-icons";

interface DashboardClientProps {
  userName: string | null;
  organizationId?: string;
}

export function DashboardClient({
  userName,
  organizationId,
}: DashboardClientProps) {
  const { isInitializing } = useWorkspaceInitialization();
  const searchParams = useSearchParams();
  const requestedStudyType = searchParams.get("new-study");
  const onboardingUseCase = useVisibleUseCases().find(
    (useCase) => useCase.studyType === requestedStudyType && !useCase.comingSoon,
  );

  const { stats, recentStudies, isLoading } = useDashboardStats(
    true,
    organizationId,
  );

  // Apply the user's "Display name format" preference to the greeting.
  const { user } = useCurrentUser();
  const { preferences } = useUserPreferences();
  const rawName = user?.name ?? userName;
  const email = user?.email ?? null;
  const displayName =
    rawName || email
      ? formatDisplayName(
          { name: rawName, email },
          preferences?.profile?.displayNamePreference,
        )
      : userName;

  const statItems = useMemo(
    () => [
      {
        key: "totalProjects",
        label: "Projects",
        icon: FolderKanban,
        value: stats.totalProjects,
      },
      {
        key: "totalStudies",
        label: "Studies",
        icon: FlaskConical,
        value: stats.totalStudies,
      },
      {
        key: "activeStudies",
        label: "Active",
        icon: Play,
        value: stats.activeStudies,
      },
      {
        key: "totalParticipants",
        label: "Responses",
        icon: Users,
        value: stats.totalParticipants,
      },
    ],
    [stats],
  );

  if (isInitializing) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-background">
        <WorkspaceInitializing />
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col items-center gap-4 bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:gap-6 sm:p-6">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
               radial-gradient(circle at 100% 0%, rgba(216, 180, 254, 0.15) 0%, rgba(233, 213, 255, 0.08) 30%, transparent 60%),
               url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='3.5' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.03'/%3E%3C/svg%3E")
             `,
          backgroundBlendMode: "overlay",
        }}
      />
      <header className="sticky top-0 z-20 -mx-4 -mt-4 mb-1 flex h-14 w-[calc(100%+2rem)] items-center gap-2 border-b border-border/50 bg-background/95 px-3 backdrop-blur-sm md:hidden">
        <SidebarTrigger className="h-11 w-11 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-base font-semibold text-foreground">
          Home
        </span>
      </header>
      <div className="w-full max-w-[1400px] flex flex-col gap-4 sm:gap-6 relative z-10">
        {onboardingUseCase ? (
          <CreateStudyWithProjectDialog
            useCase={onboardingUseCase}
            initiallyOpen
            trigger={
              <button type="button" className="sr-only">
                Create your first {onboardingUseCase.name} study
              </button>
            }
          />
        ) : null}
        <WelcomeBanner
          userName={displayName}
          activeCount={stats.activeStudies}
          entityName="study"
          entityNamePlural="studies"
        />

        <StatsRow
          stats={statItems}
          isLoading={isLoading}
          actionButton={<NewStudyDropdown />}
        />

        <RecentStudiesTable
          studies={
            recentStudies.slice(0, 4) as unknown as DashboardRecentStudy[]
          }
          isLoading={isLoading}
          getStudyTypeConfig={(studyType, study) =>
            getStudyTypeDisplay(studyType, study?.settings)
          }
          getStudyUrl={(study) =>
            `/projects/${study.project_id}/studies/${study.id}`
          }
          viewAllUrl="/projects"
        />

        <StudyTypeSection />
      </div>
    </div>
  );
}
