import { renderNav } from './modules/nav.js';
import { getProjectBySlug, getNextProject } from './data/projects.js';
import { renderCase, renderHud } from './modules/caseStudy.js';
import { initHorizontalCase } from './modules/horizontalCase.js';
import { initVideos } from './modules/utils.js';
import { initZoomSequences } from './modules/zoomSequence.js';
import { initCaseEntrance } from './modules/caseEntrance.js';
import { initMaterials } from './modules/materials.js';
import { renderCaseLogo } from './modules/caseLogo.js';

const slug = document.body.dataset.project;
const project = getProjectBySlug(slug);

if (!project) {
  throw new Error(`Unknown project slug: ${slug}`);
}

document.title = `${project.title} · Eden Barzilay`;
if (project.description) {
  document.querySelector('meta[name="description"]')?.setAttribute('content', `${project.title}: ${project.description}`);
}

renderNav(document.getElementById('nav-root'), { active: 'work' });
// THE logo, in the project's colour (the nav's one-line name is hidden here)
renderCaseLogo(document.getElementById('nav-root'));

const track = document.getElementById('case-track');
const hud = document.getElementById('case-hud');

const entries = renderCase(track, project, getNextProject(project.slug));
renderHud(hud, project, entries);

const titles = entries.map((e) => (e.next ? 'Next project' : e.si === 0 ? project.title : e.section.title));
initHorizontalCase({ track, hud, titles });
initVideos(track);
initZoomSequences(track);
initCaseEntrance(track);
initMaterials(track);
