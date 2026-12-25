import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const point = z.object({ title: text, body: text });
const PARTS = ['picture', 'zone', 'rules', 'decision', 'door', 'photo', 'queue', 'reader', 'gate', 'copy', 'person'] as const;

/** One YAML file per project. Every section is required, so a case study with a part missing fails the build. */
const work = defineCollection({
  loader: glob({ base: './src/content/work', pattern: '*.yaml' }),
  schema: ({ image }) =>
    z.object({
      name: text,
      order: z.number().int(),
      /** What it does, in one sentence, for someone who does not write software. */
      pitch: text,
      kind: text,
      stack: z.array(text).min(1),
      live: z.url().optional(),
      source: z.url().optional(),
      /** Said in place of a link when the source is private or there is no live version. */
      availability: text,
      problem: text,
      solution: text,
      contribution: text,
      /** Interface, logic, data and delivery: the four plates. */
      layers: z.object({ interface: text, logic: text, data: text, delivery: text }),
      /** What one thing goes through, station by station, for the projects whose diagram is that path. `part` is a picture from scripts/parts.ts. */
      path: z.array(point.extend({ part: z.enum(PARTS) })).optional(),
      challenges: z.array(point).min(1),
      decisions: z.array(point).min(1),
      /** Only results someone produced: what was run and what came out. `note` says when, on which commit and with what. `partial`: not all of it passed. */
      outcome: z.array(z.object({ text, note: text.optional(), partial: z.boolean().default(false) })).min(1),
      limits: z.array(text).min(1),
      cover: z.object({ src: image(), alt: text }),
      shots: z.array(z.object({ src: image(), alt: text, caption: text })).min(1),
    }),
});

export const collections = { work };
