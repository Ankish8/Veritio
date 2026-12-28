"use client";

import { useState, type ReactNode } from "react";
import {
  Copy,
  GripVertical,
  Trash2,
  ChevronDown,
  ChevronUp,
  Plus,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export interface TaskCardShellProps {
  /** Task number displayed in the header */
  taskNumber: number;
  /** What the card holds, for the names of its buttons */
  itemName?: string;
  /** Title preview shown in collapsed header */
  titlePreview: ReactNode;
  /** Whether the card is being dragged */
  isDragging?: boolean;
  /** Props spread on the drag handle element */
  dragHandleProps?: Record<string, unknown>;
  /** Called when delete button is clicked */
  onDelete: () => void;
  onPreview?: () => void;
  onDuplicate?: () => void;
  /** Optional badges to show in the header */
  headerBadges?: ReactNode;
  /** Main content area (study-type specific fields) */
  children: ReactNode;
  /** Footer content (typically post-task questions) */
  footer?: ReactNode;
  /** Initial expanded state (default: true) */
  defaultExpanded?: boolean;
  /** External control of expanded state */
  expanded?: boolean;
  /** Callback when expanded state changes */
  onExpandedChange?: (expanded: boolean) => void;
  /** Additional className for the outer container */
  className?: string;
  /** Additional props spread on the outer container (e.g., for collaborative presence) */
  containerProps?: Record<string, unknown>;
  /** Content rendered inside the container before the Collapsible (e.g., presence indicators) */
  overlay?: ReactNode;
}

export function TaskCardShell({
  taskNumber,
  itemName = "task",
  titlePreview,
  isDragging = false,
  dragHandleProps,
  onDelete,
  onPreview,
  onDuplicate,
  headerBadges,
  children,
  footer,
  defaultExpanded = true,
  expanded: controlledExpanded,
  onExpandedChange,
  className,
  containerProps,
  overlay,
}: TaskCardShellProps) {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);

  // Support both controlled and uncontrolled modes
  const isExpanded = controlledExpanded ?? internalExpanded;
  const setIsExpanded = onExpandedChange ?? setInternalExpanded;

  return (
    <div
      className={cn(
        "relative border rounded-lg bg-card",
        isDragging && "opacity-50 ring-2 ring-primary",
        className,
      )}
      {...containerProps}
    >
      {overlay}
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        {/* Header */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 py-3",
            isExpanded && "border-b border-border/50",
          )}
        >
          {/* Drag handle */}
          <div
            {...dragHandleProps}
            aria-label={`Move ${itemName} ${taskNumber}`}
            className="-m-1.5 cursor-grab active:cursor-grabbing touch-none rounded p-1.5 text-muted-foreground/50 hover:text-muted-foreground focus-visible:bg-accent focus-visible:text-foreground transition-colors"
          >
            <GripVertical className="h-4 w-4" />
          </div>

          {/* Task number pill */}
          <span className="flex-shrink-0 text-xs font-medium tabular-nums text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">
            {taskNumber}
          </span>

          {/* Title preview */}
          <CollapsibleTrigger asChild>
            <button
              type="button"
              tabIndex={-1}
              className="min-w-0 flex-1 cursor-pointer text-left text-sm font-medium text-foreground"
            >
              {/* Safari doesn't limit the lines of a button itself */}
              <span className="line-clamp-2 break-words sm:line-clamp-1">{titlePreview}</span>
            </button>
          </CollapsibleTrigger>

          {/* Optional badges */}
          {headerBadges}

          {/* Actions */}
          <div className="flex items-center gap-1">
            {onPreview && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 focus-visible:bg-accent"
                onClick={onPreview}
                aria-label={`Preview from task ${taskNumber}`}
                title="Preview from this task"
              >
                <Eye className="h-3.5 w-3.5" />
              </Button>
            )}
            {onDuplicate && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 focus-visible:bg-accent"
                onClick={onDuplicate}
                aria-label={`Duplicate ${itemName} ${taskNumber}`}
                title="Duplicate"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            )}
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 focus-visible:bg-accent"
                aria-label={`Details of ${itemName} ${taskNumber}`}
              >
                {isExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </CollapsibleTrigger>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive focus-visible:bg-accent focus-visible:text-destructive"
              onClick={onDelete}
              aria-label={`Delete ${itemName} ${taskNumber}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <CollapsibleContent>
          <div className="p-5">
            {children}

            {/* Footer (typically post-task questions) */}
            {footer && (
              <div className="mt-6 pt-5 border-t border-border/50">
                {footer}
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

export interface PostTaskQuestionsSectionProps {
  /** Number of existing questions */
  questionCount: number;
  /** Called when the add/edit button is clicked */
  onOpenEditor: () => void;
}

export function PostTaskQuestionsSection({
  questionCount,
  onOpenEditor,
}: PostTaskQuestionsSectionProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <Label className="text-sm font-medium">Post-task Questions</Label>
        <p className="text-xs text-muted-foreground mt-0.5">
          Ask participants questions after they complete this task
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onOpenEditor}>
        <Plus className="h-4 w-4 mr-2" />
        {questionCount > 0 ? "Edit Questions" : "Add Questions"}
        {questionCount > 0 && (
          <Badge variant="secondary" className="ml-2">
            {questionCount}
          </Badge>
        )}
      </Button>
    </div>
  );
}
