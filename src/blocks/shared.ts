import { z } from 'zod';

/** A link target: absolute http(s), mailto/tel, root-relative or a #fragment. */
export const Href = z
  .string()
  .min(1)
  .refine((v) => /^(https?:\/\/|mailto:|tel:|\/|#|\.{0,2}\/)/.test(v) || /^[\w-]+(\/[\w.-]*)*$/.test(v), {
    message: 'is not a safe link. Use https://…, /path, #section or mailto:…',
  });

/**
 * An image reference. `src` may be an empty string while an editor is still
 * choosing media; the validator reports that as `media/missing` and the
 * renderer shows a placeholder instead of a broken image.
 */
export const Media = z.object({
  src: z.string(),
  alt: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  /** Focal point in percent, used for `object-position`. */
  focus: z
    .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
    .optional(),
});

export const Link = z.object({
  label: z.string().min(1),
  href: Href,
});

export type MediaValue = z.infer<typeof Media>;
export type LinkValue = z.infer<typeof Link>;
