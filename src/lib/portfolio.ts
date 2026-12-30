import { getCollection } from 'astro:content';
import { projectRepos } from '../data/project-config';

export interface DemoLink {
	href: string;
	external: boolean;
}

export interface WorkItem {
	title: string;
	description?: string;
	image?: string;
	tags?: string[];
	release?: string;
	projectHref?: string;
	demo?: DemoLink;
}

// Resolve the URL once for the home page, both indexes and the project header.
// A demo can have a different public slug from the project it belongs to.
export async function getPortfolio() {
	const [repos, externalProjects, demos] = await Promise.all([
		getCollection('projects'),
		getCollection('externalProjects'),
		getCollection('demos'),
	]);
	const demoIds = new Map(projectRepos.map(({ repo, path, demoSlug }) => [
		path ?? repo, demoSlug ?? path ?? repo,
	]));
	// An external entry can remain cached after its slug moves to GitHub.
	const repoIds = new Set(repos.map(({ id }) => id));
	const external = externalProjects.filter(({ id }) => !repoIds.has(id));
	const links = new Map<string, DemoLink>();
	const demoItems: (WorkItem & { sortOrder: number })[] = demos.map(({ id, data }) => {
		const demo = {
			href: data.external ? data.url : `/demos/${id}/`,
			external: data.external,
		};
		links.set(id, demo);
		return { title: data.title, description: data.description, image: data.image, sortOrder: data.sortOrder, demo };
	});
	for (const { data } of external) {
		demoItems.push({
			title: data.title,
			description: data.description,
			sortOrder: data.sortOrder,
			demo: { href: data.demoUrl, external: true },
		});
	}

	const projects = [...repos, ...external]
		.sort((a, b) => a.data.sortOrder - b.data.sortOrder)
		.map((entry) => {
			const { id, data } = entry;
			return {
				entry,
				projectHref: `/projects/${id}/`,
				title: data.title,
				description: data.description,
				tags: data.tags,
				release: 'release' in data ? data.release : undefined,
				demo: 'demoUrl' in data
					? { href: data.demoUrl, external: true }
					: links.get(demoIds.get(id) ?? id),
			};
		});

	return { projects, demos: demoItems.sort((a, b) => a.sortOrder - b.sortOrder) };
}
