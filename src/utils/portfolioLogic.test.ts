import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS } from '../data/siteContent';
import {
  filterProjectsByTag,
  formatLisbonTime,
  formatMetricValue,
  getProjectAndNext,
  parseRoute,
  validateBriefField,
  validateBriefForm,
} from './portfolioLogic';

test('parseRoute resolves home, section anchors, work index, case studies, and contact', () => {
  assert.deepEqual(parseRoute(''), { view: 'home', section: undefined });
  assert.deepEqual(parseRoute('#top'), { view: 'home', section: 'top' });
  assert.deepEqual(parseRoute('#services'), { view: 'home', section: 'services' });
  assert.deepEqual(parseRoute('#about'), { view: 'home', section: 'about' });
  assert.deepEqual(parseRoute('#/work'), { view: 'work' });
  assert.deepEqual(parseRoute('#/work/oto-reverb'), { view: 'case', slug: 'oto-reverb' });
  assert.deepEqual(parseRoute('#/work/unknown-slug'), { view: 'work' });
  assert.deepEqual(parseRoute('#/contact'), { view: 'contact' });
});

test('filterProjectsByTag returns exact category subsets', () => {
  assert.equal(filterProjectsByTag(PROJECTS, 'All').length, 4);
  assert.deepEqual(
    filterProjectsByTag(PROJECTS, 'Product').map((p) => p.slug),
    ['oto-reverb', 'vael-no-7'],
  );
  assert.deepEqual(
    filterProjectsByTag(PROJECTS, 'Interactive').map((p) => p.slug),
    ['archive-95'],
  );
  assert.deepEqual(
    filterProjectsByTag(PROJECTS, 'Installation').map((p) => p.slug),
    ['koi-orbit'],
  );
});

test('getProjectAndNext wraps from last project back to first', () => {
  const first = getProjectAndNext(PROJECTS, 'oto-reverb');
  assert.ok(first);
  assert.equal(first.nextProject.slug, 'vael-no-7');

  const last = getProjectAndNext(PROJECTS, 'koi-orbit');
  assert.ok(last);
  assert.equal(last.nextProject.slug, 'oto-reverb');

  assert.equal(getProjectAndNext(PROJECTS, 'missing'), null);
});

test('validateBriefForm rejects empty or invalid submissions and accepts valid briefs', () => {
  const emptyErrors = validateBriefForm({
    name: '',
    email: '',
    projectType: 'Interactive site',
    budget: '€10k – €25k',
    message: '',
  });
  assert.ok(emptyErrors.name);
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.message);

  assert.ok(validateBriefField('email', 'not-an-email'));
  assert.equal(validateBriefField('email', 'claire@otoaudio.co'), undefined);

  const validErrors = validateBriefForm({
    name: 'Claire Vega',
    email: 'claire@otoaudio.co',
    projectType: 'Product 3D',
    budget: '€25k – €50k',
    message: 'Launching a spatial audio speaker in Q1 and need a Three.js configurator.',
  });
  assert.deepEqual(validErrors, {});
});

test('formatLisbonTime returns HH:MM:SS and timezone code', () => {
  const result = formatLisbonTime(new Date('2026-12-14T17:51:39Z'));
  assert.match(result.clock, /^\d{2}:\d{2}:\d{2}$/);
  assert.ok(result.zone.length >= 2);
});

test('formatMetricValue formats decimals, integers, and thousands cleanly', () => {
  assert.equal(formatMetricValue(3.2, 1, '×'), '3.2×');
  assert.equal(formatMetricValue(60, undefined, ' fps'), '60 fps');
  assert.equal(formatMetricValue(5400, undefined, ''), '5,400');
  assert.equal(formatMetricValue(0, undefined, ''), '0');
});
