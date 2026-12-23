import ProjectsTransition from "../../components/transitions/ProjectsTransition";
import SectionHeading from "../../components/ui/SectionHeading";
import ProjectCard from "../../components/ui/ProjectCard";
import { PROJECT_CARDS } from "../config/projectsConfig";

export default function Projects() {
  return (
    <ProjectsTransition>
      <main className="section-page mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <SectionHeading
          as="h1"
          eyebrow="Case studies"
          title="Projects"
          subtitle="Things I've built"
        />
        {PROJECT_CARDS.length === 0 ? (
          <p className="text-muted-foreground">No Projects</p>
        ) : (
          <ul className="flex flex-col gap-5 sm:gap-6 text-balance">
            {PROJECT_CARDS.map((project, idx) => (
              <li key={project.path}>
                <ProjectCard
                  index={idx}
                  name={project.name}
                  summary={project.summary}
                  techStack={project.techStack}
                  image={project.image}
                  to={`/projects/${project.path}`}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
    </ProjectsTransition>
  );
}
