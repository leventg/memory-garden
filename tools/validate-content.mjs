#!/usr/bin/env node
// İçerik dosyalarını docs/CONTENT.md'deki şemaya göre doğrular.
// Kullanım: node tools/validate-content.mjs [dosya.json ...]   (argümansız: content/index.json'daki tüm dosyalar)
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = new Set(['mcq', 'tf', 'cloze', 'match', 'order']);
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isStr = (v, max) => typeof v === 'string' && v.trim().length > 0 && (!max || v.length <= max);
// Büyük/küçük harfe duyarlı: Σ ile σ, ya da X ile x matematikte farklı şeylerdir.
const uniq = (arr) => new Set(arr.map((s) => String(s).trim())).size === arr.length;

export function validateSubject(subject, seenIds = new Set()) {
  const errors = [];
  const err = (where, msg) => errors.push(`${where}: ${msg}`);

  if (!isStr(subject.id) || !ID_RE.test(subject.id)) err('subject', `geçersiz id "${subject.id}"`);
  if (!isStr(subject.name)) err('subject', 'name eksik');
  if (!isStr(subject.emoji)) err('subject', 'emoji eksik');
  if (!Array.isArray(subject.topics) || subject.topics.length === 0) {
    err('subject', 'topics boş');
    return errors;
  }

  const topicIds = new Set();
  for (const topic of subject.topics) {
    const tw = `topic ${topic.id}`;
    if (!isStr(topic.id) || !ID_RE.test(topic.id)) err(tw, 'geçersiz id');
    if (!String(topic.id).startsWith(`${subject.id}-`)) err(tw, `id "${subject.id}-" ile başlamalı`);
    if (topicIds.has(topic.id)) err(tw, 'tekrarlanan konu id');
    topicIds.add(topic.id);
    if (!isStr(topic.name)) err(tw, 'name eksik');
    if (topic.hl !== undefined && typeof topic.hl !== 'boolean') err(tw, 'hl true/false olmalı');
    if (!Array.isArray(topic.items) || topic.items.length === 0) {
      err(tw, 'items boş');
      continue;
    }

    for (const it of topic.items) {
      const w = `item ${it.id}`;
      if (!isStr(it.id) || !ID_RE.test(it.id)) err(w, 'geçersiz id');
      if (!String(it.id).startsWith(`${topic.id}-`)) err(w, `id "${topic.id}-" ile başlamalı`);
      if (seenIds.has(it.id)) err(w, 'tekrarlanan madde id');
      seenIds.add(it.id);
      if (!TYPES.has(it.type)) {
        err(w, `bilinmeyen type "${it.type}"`);
        continue;
      }
      if (!isStr(it.q, 240)) err(w, 'q eksik ya da 240 karakterden uzun');
      if (!isStr(it.explain, 280)) err(w, 'explain eksik ya da 280 karakterden uzun');
      for (const key of Object.keys(it).filter((k) => /^explain[A-Z][a-z]$/.test(k))) {
        if (!isStr(it[key], 280)) err(w, `${key} boş ya da 280 karakterden uzun`);
      }
      if (it.hl !== undefined && typeof it.hl !== 'boolean') err(w, 'hl true/false olmalı');
      if (/\\\(|\\frac|\\times|\^\{/.test(`${it.q} ${it.explain}`)) err(w, 'LaTeX kullanılmış; Unicode kullan');

      if (it.type === 'mcq') {
        if (!Array.isArray(it.choices) || it.choices.length !== 4 || !it.choices.every((c) => isStr(c, 140))) {
          err(w, 'choices tam 4 dolu metin olmalı (en çok 140 karakter)');
        } else {
          if (!uniq(it.choices)) err(w, 'choices benzersiz olmalı');
          if (it.choices.some((c) => /\b(all|none) of the above\b|\bboth [A-D] and [A-D]\b/i.test(c))) {
            err(w, 'konuma bağlı seçenek ("all of the above" vb.) kullanılamaz');
          }
        }
        if (!Number.isInteger(it.answer) || it.answer < 0 || it.answer > 3) err(w, 'answer 0–3 arası indeks olmalı');
      }
      if (it.type === 'tf' && typeof it.answer !== 'boolean') err(w, 'answer true/false olmalı');
      if (it.type === 'cloze') {
        if ((String(it.q).match(/___/g) || []).length !== 1) err(w, 'q içinde tam bir tane ___ olmalı');
        if (!Array.isArray(it.answers) || it.answers.length === 0 || !it.answers.every((a) => isStr(a, 40))) {
          err(w, 'answers en az bir kısa metin içermeli');
        } else if (it.answers[0].trim().split(/\s+/).length > 3) {
          err(w, 'asıl cevap en çok 3 kelime olmalı');
        }
      }
      if (it.type === 'match') {
        const ok =
          Array.isArray(it.pairs) &&
          it.pairs.length >= 4 &&
          it.pairs.length <= 5 &&
          it.pairs.every((p) => Array.isArray(p) && p.length === 2 && isStr(p[0], 60) && isStr(p[1], 60));
        if (!ok) err(w, 'pairs 4–5 adet [sol, sağ] olmalı (her biri en çok 60 karakter)');
        else if (!uniq(it.pairs.map((p) => p[0])) || !uniq(it.pairs.map((p) => p[1]))) {
          err(w, 'pairs sol/sağ tarafları benzersiz olmalı');
        }
      }
      if (it.type === 'order') {
        const ok =
          Array.isArray(it.items) && it.items.length >= 4 && it.items.length <= 6 && it.items.every((s) => isStr(s, 60));
        if (!ok) err(w, 'items 4–6 metin olmalı (her biri en çok 60 karakter)');
        else if (!uniq(it.items)) err(w, 'items benzersiz olmalı');
      }
    }
  }
  return errors;
}

function main() {
  let files = process.argv.slice(2);
  if (files.length === 0) {
    const index = JSON.parse(readFileSync(join(ROOT, 'content/index.json'), 'utf8'));
    const ids = index.subjects.map((s) => s.id);
    if (new Set(ids).size !== ids.length) {
      console.error('✗ content/index.json: tekrarlanan ders id');
      process.exit(1);
    }
    files = index.subjects.filter((s) => s.pack).map((s) => join(ROOT, 'content', s.pack));
  }
  const seen = new Set();
  let failed = false;
  for (const file of files) {
    let subject;
    try {
      subject = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      console.error(`✗ ${file}: okunamadı/JSON hatası — ${e.message}`);
      failed = true;
      continue;
    }
    const errors = validateSubject(subject, seen);
    const topics = subject.topics?.length ?? 0;
    const items = (subject.topics ?? []).reduce((n, t) => n + (t.items?.length ?? 0), 0);
    const byType = {};
    for (const t of subject.topics ?? []) for (const it of t.items ?? []) byType[it.type] = (byType[it.type] || 0) + 1;
    if (errors.length) {
      failed = true;
      console.error(`✗ ${file}: ${errors.length} hata`);
      for (const e of errors) console.error(`    ${e}`);
    } else {
      console.log(`✓ ${file}: ${topics} konu, ${items} madde ${JSON.stringify(byType)}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
