import { projects } from "./content";

type Repo = {
  name: string;
  private: boolean;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
  open_issues_count: number;
};

export function selectPublicPortfolio(repos: Repo[]) {
  return projects.flatMap((project) => {
    const repo = repos.find(
      (candidate) =>
        candidate.private === false && candidate.name.toLowerCase() === project.repo.toLowerCase(),
    );
    if (!repo) return [];
    return [
      {
        name: project.repo,
        html_url: `https://github.com/Jussray/${project.repo}`,
        language: repo.language,
        stargazers_count: repo.stargazers_count,
        pushed_at: repo.pushed_at,
        open_issues_count: repo.open_issues_count,
      },
    ];
  });
}
