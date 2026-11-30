import { existsSync, readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

export const STATUSES = ['published', 'in-development', 'coming-soon'];
export const LEVELS = ['iniciante', 'intermediario', 'avancado'];
export const QUIZ_TYPES = ['multiple-choice', 'true-false'];
export const LAB_TYPES = ['steps', 'tokens'];
export const FORMATS = ['videoaula', 'tutorial-em-video', 'curso', 'apostila',
  'guia', 'artigo', 'material-complementar'];
export const URL_PROTOCOLS = ['https:', 'mailto:'];
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TRACK_COUNT = 7;
export const OG_SIZE = { width: 1200, height: 630 };
export const OUT_DIR = 'site';

export class BuildError extends Error {
  constructor(file, field, message) {
    super(`${file}: ${field}: ${message}`);
    this.name = 'BuildError';
    this.file = file;
    this.field = field;
  }
}

/** URL externa segura (https, mailto) ou caminho interno iniciado por "/". */
export function isSafeUrl(value) {
  if (typeof value !== 'string' || value === '' || value.includes('\\')) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    return URL_PROTOCOLS.includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** Resolve `relative` dentro de `base`; lança se o resultado escapar de `base`. */
export function safeJoin(base, relative) {
  const root = resolve(base);
  const target = resolve(root, relative);
  if (target !== root && !target.startsWith(root + sep)) {
    throw new Error(`caminho fora de ${base}: ${relative}`);
  }
  return target;
}

/** Coletor de erros ligado a um arquivo-fonte. */
function checker(file, errors) {
  const fail = (field, message) => {
    errors.push(new BuildError(file, field, message));
    return false;
  };
  return {
    fail,
    string(obj, key, path = key) {
      const ok = typeof obj?.[key] === 'string' && obj[key].trim() !== '';
      return ok || fail(path, 'texto obrigatório ausente ou vazio');
    },
    object(obj, key, path = key) {
      const v = obj?.[key];
      const ok = v !== null && typeof v === 'object' && !Array.isArray(v);
      return ok || fail(path, 'objeto obrigatório ausente');
    },
    array(obj, key, path = key) {
      const ok = Array.isArray(obj?.[key]) && obj[key].length > 0;
      return ok || fail(path, 'lista obrigatória ausente ou vazia');
    },
    url(obj, key, path = key) {
      return isSafeUrl(obj?.[key]) || fail(path, 'URL ausente ou com esquema não permitido (use https:, mailto: ou caminho iniciado por "/")');
    },
    oneOf(obj, key, allowed, path = key) {
      return allowed.includes(obj?.[key]) || fail(path, `valor inválido "${obj?.[key]}"; use um de: ${allowed.join(', ')}`);
    },
    slug(obj, key, path = key) {
      const ok = typeof obj?.[key] === 'string' && SLUG_RE.test(obj[key]);
      return ok || fail(path, 'identificador deve ter só letras minúsculas, números e hífens');
    },
    strings(obj, key, path = key) {
      const v = obj?.[key];
      const ok = Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === 'string' && s.trim() !== '');
      return ok || fail(path, 'lista de textos obrigatória ausente, vazia ou com item vazio');
    },
    /** Lista não vazia no topo do arquivo; chama `each(item, caminho)` e recusa `key` repetida. */
    list(value, path, each, key) {
      if (!Array.isArray(value) || value.length === 0) return fail(path, 'lista obrigatória ausente ou vazia');
      const seen = new Set();
      value.forEach((item, i) => {
        const at = `${path}[${i}]`;
        each(item, at);
        if (key && typeof item?.[key] === 'string') {
          if (seen.has(item[key])) fail(`${at}.${key}`, `identificador duplicado "${item[key]}"`);
          seen.add(item[key]);
        }
      });
      return true;
    },
  };
}

const TRACK_IDS = Array.from({ length: TRACK_COUNT }, (_, i) => String(i + 1).padStart(2, '0'));

function validatePaths(paths, errors) {
  const c = checker('data/paths.json', errors);
  c.list(paths, 'paths', (item, at) => {
    for (const key of ['title', 'description', 'icon']) c.string(item, key, `${at}.${key}`);
    c.oneOf(item, 'trackId', TRACK_IDS, `${at}.trackId`);
  });
}

function validateTechnologies(tech, errors) {
  const c = checker('data/technologies.json', errors);
  const categories = [];
  c.list(tech?.categories, 'categories', (cat, at) => {
    if (c.slug(cat, 'id', `${at}.id`)) categories.push(cat.id);
    c.string(cat, 'label', `${at}.label`);
    c.string(cat, 'icon', `${at}.icon`);
  }, 'id');
  c.list(tech?.items, 'items', (item, at) => {
    c.slug(item, 'slug', `${at}.slug`);
    c.string(item, 'name', `${at}.name`);
    c.string(item, 'summary', `${at}.summary`);
    c.strings(item, 'uses', `${at}.uses`);
    c.oneOf(item, 'category', categories, `${at}.category`);
    const hasDocs = item?.docsUrl !== undefined;
    const hasInternal = item?.internalUrl !== undefined;
    if (hasDocs === hasInternal) c.fail(at, 'informe exatamente um entre docsUrl e internalUrl');
    else if (hasDocs && !/^https:/.test(item.docsUrl)) c.fail(`${at}.docsUrl`, 'deve ser uma URL https:');
    else if (hasDocs) c.url(item, 'docsUrl', `${at}.docsUrl`);
    else if (typeof item.internalUrl !== 'string' || !item.internalUrl.startsWith('/')) c.fail(`${at}.internalUrl`, 'deve começar com "/"');
    else c.url(item, 'internalUrl', `${at}.internalUrl`);
  }, 'slug');
}

function validateHighlights(highlights, errors) {
  const c = checker('data/highlights.json', errors);
  c.list(highlights, 'highlights', (item, at) => {
    c.slug(item, 'id', `${at}.id`);
    for (const key of ['title', 'icon', 'intro']) c.string(item, key, `${at}.${key}`);
    c.strings(item, 'topics', `${at}.topics`);
    c.oneOf(item, 'trackId', TRACK_IDS, `${at}.trackId`);
  }, 'id');
}

function validateGlossary(glossary, errors) {
  const c = checker('data/glossary.json', errors);
  const categories = [];
  c.list(glossary?.categories, 'categories', (cat, at) => {
    if (c.slug(cat, 'id', `${at}.id`)) categories.push(cat.id);
    c.string(cat, 'label', `${at}.label`);
  }, 'id');

  const terms = Array.isArray(glossary?.terms) ? glossary.terms : [];
  const slugs = new Set(terms.map((term) => term?.slug));
  c.list(glossary?.terms, 'terms', (term, at) => {
    c.slug(term, 'slug', `${at}.slug`);
    for (const key of ['term', 'simple', 'technical', 'example']) c.string(term, key, `${at}.${key}`);
    c.oneOf(term, 'category', categories, `${at}.category`);

    if (!Array.isArray(term?.related)) c.fail(`${at}.related`, 'lista obrigatória (pode ser vazia)');
    else term.related.forEach((slug, i) => {
      if (slug === term.slug) c.fail(`${at}.related[${i}]`, 'termo não pode se relacionar consigo mesmo');
      else if (!slugs.has(slug)) c.fail(`${at}.related[${i}]`, `termo relacionado inexistente "${slug}"`);
    });

    if (!Array.isArray(term?.references)) c.fail(`${at}.references`, 'lista obrigatória (pode ser vazia)');
    else term.references.forEach((ref, i) => {
      c.string(ref, 'label', `${at}.references[${i}].label`);
      if (!/^https:/.test(ref?.url ?? '')) c.fail(`${at}.references[${i}].url`, 'deve ser uma URL https:');
    });
  }, 'slug');
}

const DIR_RE = /^\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;

function validateCurriculum(tracks, errors) {
  const c = checker('data/curriculum.json', errors);
  if (!Array.isArray(tracks) || tracks.length !== TRACK_COUNT) {
    c.fail('curriculum', `devem existir exatamente ${TRACK_COUNT} trilhas`);
    return;
  }
  tracks.forEach((track, i) => {
    const at = `curriculum[${i}]`;
    if (track?.id !== TRACK_IDS[i]) c.fail(`${at}.id`, `esperado "${TRACK_IDS[i]}" (trilhas em ordem, de 01 a 07)`);
    const dirOk = typeof track?.dir === 'string' && DIR_RE.test(track.dir) && track.dir.startsWith(`${TRACK_IDS[i]}-`);
    if (!dirOk) c.fail(`${at}.dir`, `deve ter o formato "${TRACK_IDS[i]}-nome-da-trilha"`);
    c.slug(track, 'slug', `${at}.slug`);
    c.string(track, 'title', `${at}.title`);
    c.string(track, 'description', `${at}.description`);
    c.oneOf(track, 'level', LEVELS, `${at}.level`);
    c.oneOf(track, 'status', STATUSES, `${at}.status`);
    c.strings(track, 'objectives', `${at}.objectives`);
    if (!Array.isArray(track?.prerequisites)) c.fail(`${at}.prerequisites`, 'lista obrigatória (pode ser vazia)');

    const seen = new Set();
    let published = 0;
    c.list(track?.modules, `${at}.modules`, (module, mAt) => {
      c.string(module, 'title', `${mAt}.title`);
      c.list(module?.lessons, `${mAt}.lessons`, (lesson, lAt) => {
        if (typeof lesson?.dir !== 'string' || !DIR_RE.test(lesson.dir)) c.fail(`${lAt}.dir`, 'deve ter o formato "01-nome-da-aula"');
        else if (seen.has(lesson.dir)) c.fail(`${lAt}.dir`, `aula duplicada "${lesson.dir}" na trilha`);
        seen.add(lesson?.dir);
        c.string(lesson, 'title', `${lAt}.title`);
        if (!c.oneOf(lesson, 'status', STATUSES, `${lAt}.status`)) return;
        if (lesson.status !== 'published') return;
        published++;
        if (track.status !== 'published') c.fail(`${lAt}.status`, 'aula publicada em trilha não publicada');
      });
    });
    if (track?.status === 'published' && published === 0) c.fail(`${at}.status`, 'trilha publicada precisa de ao menos uma aula publicada');
  });
}

function validateQuiz(quiz, file, errors) {
  const c = checker(file, errors);
  c.list(quiz?.questions, 'questions', (question, at) => {
    c.string(question, 'prompt', `${at}.prompt`);
    c.string(question, 'explanation', `${at}.explanation`);
    const typeOk = c.oneOf(question, 'type', QUIZ_TYPES, `${at}.type`);
    if (!c.strings(question, 'options', `${at}.options`)) return;
    const count = question.options.length;
    if (typeOk && question.type === 'true-false' && count !== 2) c.fail(`${at}.options`, 'verdadeiro ou falso deve ter exatamente 2 opções');
    if (typeOk && question.type === 'multiple-choice' && count < 2) c.fail(`${at}.options`, 'múltipla escolha deve ter ao menos 2 opções');
    if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= count) {
      c.fail(`${at}.answer`, `deve ser o índice da opção correta, de 0 a ${count - 1}`);
    }
  });
}

/** Carrega metadata.json, docs/pt-br.md e o quiz.json opcional de uma aula publicada. Devolve null se houver erro. */
function loadLesson(root, track, ref, errors) {
  const id = `${track.dir}/${ref.dir}`;
  const base = `content/phases/${id}`;
  const before = errors.length;
  const meta = readJson(root, `${base}/metadata.json`, errors);
  if (meta) {
    const c = checker(`${base}/metadata.json`, errors);
    c.string(meta, 'description');
    c.strings(meta, 'objectives');
    if (!Number.isInteger(meta.durationMinutes) || meta.durationMinutes <= 0) c.fail('durationMinutes', 'deve ser um número inteiro maior que zero');
    if (!Array.isArray(meta.prerequisites)) c.fail('prerequisites', 'lista obrigatória (pode ser vazia)');
    if (typeof meta.provisional !== 'boolean') c.fail('provisional', 'deve ser true ou false');
    if (meta.keywords !== undefined && !Array.isArray(meta.keywords)) c.fail('keywords', 'deve ser uma lista');
  }

  let markdown = '';
  try {
    markdown = readFileSync(safeJoin(root, `${base}/docs/pt-br.md`), 'utf8');
  } catch { /* tratado abaixo */ }
  if (!markdown.trim()) errors.push(new BuildError(`${base}/docs/pt-br.md`, '(arquivo)', 'aula publicada sem texto'));

  let quiz = null;
  if (existsSync(safeJoin(root, `${base}/quiz.json`))) {
    quiz = readJson(root, `${base}/quiz.json`, errors);
    if (quiz) validateQuiz(quiz, `${base}/quiz.json`, errors);
  }

  if (errors.length > before) return null;
  return {
    id, trackId: track.id, trackTitle: track.title, dir: ref.dir, title: ref.title,
    description: meta.description, durationMinutes: meta.durationMinutes, objectives: meta.objectives,
    prerequisites: meta.prerequisites, provisional: meta.provisional, keywords: meta.keywords ?? [],
    markdown, source: `${base}/docs/pt-br.md`, quiz, url: `/lessons/${id}/`,
  };
}

/** Valida data/tutorials.json e carrega o texto dos tutoriais publicados. */
function validateTutorials(root, tutorials, technologies, errors) {
  const c = checker('data/tutorials.json', errors);
  const techSlugs = (technologies?.items ?? []).map((item) => item?.slug);
  const categories = [];
  c.list(tutorials?.categories, 'categories', (cat, at) => {
    if (c.slug(cat, 'id', `${at}.id`)) categories.push(cat.id);
    c.string(cat, 'label', `${at}.label`);
  }, 'id');
  c.list(tutorials?.items, 'items', (item, at) => {
    const slugOk = c.slug(item, 'slug', `${at}.slug`);
    c.string(item, 'title', `${at}.title`);
    c.string(item, 'description', `${at}.description`);
    c.oneOf(item, 'technology', techSlugs, `${at}.technology`);
    c.oneOf(item, 'category', categories, `${at}.category`);
    c.oneOf(item, 'level', LEVELS, `${at}.level`);
    if (typeof item?.provisional !== 'boolean') c.fail(`${at}.provisional`, 'deve ser true ou false');
    if (!c.oneOf(item, 'status', STATUSES, `${at}.status`) || item.status !== 'published' || !slugOk) return;

    const source = `content/tutorials/${item.slug}.md`;
    let markdown = '';
    try {
      markdown = readFileSync(safeJoin(root, source), 'utf8');
    } catch { /* tratado abaixo */ }
    if (!markdown.trim()) errors.push(new BuildError(source, '(arquivo)', 'tutorial publicado sem texto'));
    item.markdown = markdown;
    item.source = source;
    item.url = `/tutoriais/${item.slug}/`;
  }, 'slug');
}

function validateLab(lab, errors) {
  const c = checker('data/lab.json', errors);
  c.list(lab, 'lab', (item, at) => {
    c.slug(item, 'slug', `${at}.slug`);
    c.string(item, 'title', `${at}.title`);
    c.string(item, 'description', `${at}.description`);
    if (!c.oneOf(item, 'type', LAB_TYPES, `${at}.type`)) return;
    if (item.type === 'tokens') {
      c.string(item, 'sample', `${at}.sample`);
      return;
    }
    c.list(item.steps, `${at}.steps`, (step, sAt) => {
      c.string(step, 'text', `${sAt}.text`);
      if (c.strings(step, 'highlight', `${sAt}.highlight`) && !step.highlight.every((part) => SLUG_RE.test(part))) {
        c.fail(`${sAt}.highlight`, 'nomes de parte devem ter só letras minúsculas, números e hífens');
      }
    });
  }, 'slug');
}

function validateFaq(faq, errors) {
  const c = checker('data/faq.json', errors);
  c.list(faq, 'faq', (item, at) => {
    c.string(item, 'question', `${at}.question`);
    c.string(item, 'answer', `${at}.answer`);
  });
}

function validateMaterials(materials, errors) {
  const c = checker('data/videos.json', errors);
  c.list(materials, 'videos', (item, at) => {
    c.slug(item, 'slug', `${at}.slug`);
    c.string(item, 'title', `${at}.title`);
    c.string(item, 'description', `${at}.description`);
    c.oneOf(item, 'format', FORMATS, `${at}.format`);
    if (!c.oneOf(item, 'status', STATUSES, `${at}.status`)) return;
    if (item.status === 'published') c.url(item, 'url', `${at}.url`);
    else if (item.url !== undefined) c.fail(`${at}.url`, 'só conteúdo publicado pode ter endereço');
  }, 'slug');
}

function readJson(root, file, errors) {
  let text;
  try {
    text = readFileSync(safeJoin(root, file), 'utf8');
  } catch {
    errors.push(new BuildError(file, '(arquivo)', 'não encontrado'));
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    errors.push(new BuildError(file, '(arquivo)', `JSON inválido: ${err.message}`));
    return null;
  }
}

function validateConfig(config, errors) {
  const c = checker('config/site.json', errors);
  for (const key of ['name', 'tagline', 'eyebrow', 'description', 'lang']) c.string(config, key);

  if (c.string(config, 'baseUrl')) {
    let url = null;
    try { url = new URL(config.baseUrl); } catch { /* tratado abaixo */ }
    if (!url || url.protocol !== 'https:') c.fail('baseUrl', 'deve ser uma URL https:');
    else if (config.baseUrl.endsWith('/')) c.fail('baseUrl', 'não deve terminar com barra');
  }

  if (c.array(config, 'nav')) {
    config.nav.forEach((item, i) => {
      c.string(item, 'label', `nav[${i}].label`);
      c.url(item, 'href', `nav[${i}].href`);
    });
  }

  if (c.object(config, 'links')) {
    for (const key of ['github', 'instagram', 'threads', 'youtube', 'linkedin', 'email']) {
      c.url(config.links, key, `links.${key}`);
    }
  }

  if (c.object(config, 'author')) {
    for (const key of ['name', 'role', 'bio', 'photo', 'photoAlt']) {
      c.string(config.author, key, `author.${key}`);
    }
  }

  if (c.object(config, 'licenses')) {
    c.string(config.licenses, 'code', 'licenses.code');
    c.string(config.licenses, 'content', 'licenses.content');
  }

  if (c.object(config, 'legal')) {
    for (const key of ['privacy', 'terms']) {
      if (config.legal[key] !== null) c.url(config.legal, key, `legal.${key}`);
    }
  }
}

/** Lê e valida todas as fontes. Lança AggregateError de BuildError se houver problema. */
export function loadSite(root) {
  const errors = [];
  const config = readJson(root, 'config/site.json', errors);
  if (config) validateConfig(config, errors);

  const data = {};
  for (const [name, file, validate] of [
    ['paths', 'data/paths.json', validatePaths],
    ['technologies', 'data/technologies.json', validateTechnologies],
    ['glossary', 'data/glossary.json', validateGlossary],
    ['highlights', 'data/highlights.json', validateHighlights],
    ['lab', 'data/lab.json', validateLab],
    ['faq', 'data/faq.json', validateFaq],
    ['materials', 'data/videos.json', validateMaterials],
  ]) {
    data[name] = readJson(root, file, errors);
    if (data[name]) validate(data[name], errors);
  }

  data.tutorials = readJson(root, 'data/tutorials.json', errors);
  if (data.tutorials) validateTutorials(root, data.tutorials, data.technologies, errors);

  // Só tenta ler as aulas se o currículo estiver íntegro; senão os erros se multiplicam.
  const curriculumErrors = errors.length;
  const tracks = readJson(root, 'data/curriculum.json', errors);
  if (tracks) validateCurriculum(tracks, errors);
  const lessons = [];
  if (tracks && errors.length === curriculumErrors) {
    for (const track of tracks) {
      for (const module of track.modules) {
        for (const ref of module.lessons) {
          if (ref.status !== 'published') continue;
          const lesson = loadLesson(root, track, ref, errors);
          if (!lesson) continue;
          ref.url = lesson.url;
          lessons.push(lesson);
        }
      }
    }
  }

  if (errors.length) throw new AggregateError(errors, `${errors.length} erro(s) de validação`);
  data.tracks = tracks;
  data.lessons = lessons;

  data.glossary.terms.sort((a, b) => a.term.localeCompare(b.term, 'pt-BR'));
  for (const term of data.glossary.terms) term.url = `/termos/${term.slug}/`;
  return { config, ...data };
}
