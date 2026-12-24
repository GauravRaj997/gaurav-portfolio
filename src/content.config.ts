import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const point = z.object({ title: text, body: text });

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
      challenges: z.array(point).min(1),
      decisions: z.array(point).min(1),
      /** Only results someone produced: say what was run, and where. */
      outcome: z.array(text).min(1),
      limits: z.array(text).min(1),
      cover: z.object({ src: image(), alt: text }),
      shots: z.array(z.object({ src: image(), alt: text, caption: text })).min(1),
    }),
});

export const collections = { work };
