"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface AssignedProject {
  project_id: number;
  label: string;
}

interface AssignedProjectsProps {
  projects: AssignedProject[];
}

/**
 * The projects someone is staffed on, on one line under their name, and the
 * whole list on hover: the column is narrow, and the list is not.
 */
export function AssignedProjects({ projects }: AssignedProjectsProps) {
  if (projects.length === 0) {
    return <p className="text-xs text-slate-400">Aucun projet assigné</p>;
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <p
            tabIndex={0}
            className="max-w-48 cursor-help truncate text-xs text-slate-500 focus-visible:outline-2 focus-visible:outline-sky-500"
          />
        }
      >
        {projects.map((project) => project.label).join(" · ")}
      </TooltipTrigger>
      <TooltipContent align="start" className="max-w-72">
        <p className="mb-1 text-xs font-medium text-slate-700">
          {projects.length > 1 ? `Sur ${projects.length} projets` : "Sur 1 projet"}
        </p>
        <ul className="space-y-0.5 text-xs text-slate-700">
          {projects.map((project) => (
            <li key={project.project_id}>{project.label}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
