import {
  clientPreview,
  localPreview,
  portfolioReleased,
} from "@/content/projects";
import {
  explorerProjects,
  exteriorBuildings,
  type ExplorerProject,
} from "./manifest";

export function availableExperiences() {
  return portfolioReleased ||
    (localPreview &&
      !clientPreview &&
      process.env.LOBO_RAINALDI_LOCAL_FILES === "1")
    ? explorerProjects.filter(
        (project) => exteriorBuildings(project).length > 0,
      )
    : [];
}

export function experienceUrl(project: ExplorerProject) {
  return "/esplora/" + project.projectId;
}
