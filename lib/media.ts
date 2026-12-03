import mime from "mime"
import type { TypeWithID } from "payload"
import type { FullyUndefinable } from "@cutticat/types"
import { populatedRelation, type Relation } from "./relations.ts"

/**
 * Part of a Payload upload document that the media helpers read.
 *
 * Both fields are optional, as in the types `payload generate:types` emits, so a document of any
 * collection fits. Pass upload fields only: for other documents the helpers give `undefined` or
 * `false`.
 */
export type UploadDoc = FullyUndefinable<{
  /** File URL, as Payload serves it. */
  url: string | null
  /** MIME type Payload stored on upload. Some files have none. */
  mimeType: string | null
}>

/**
 * Upload document with a URL: what {@link hasUrl} narrows to and what {@link renderableImage}
 * and {@link webRasterImage} return. Says nothing about the file type.
 *
 * @typeParam T - Upload document.
 */
export type UploadWithUrl<T extends UploadDoc> = T & { url: string }

/** Stored types that only say "some file": the extension of the URL tells more. */
const genericMimeTypes: ReadonlySet<string> = new Set([
  "application/octet-stream",
  "binary/octet-stream",
])

/**
 * Returns the MIME type of an uploaded file.
 *
 * Takes the relationship field as is: an id or an empty field gives `undefined`. Takes `mimeType`
 * when it is set, without parameters such as `; charset=utf-8`. When it is empty or only says
 * `application/octet-stream`, which browsers send for files they do not know, looks the extension
 * of the `url` path up in the full [`mime`](https://www.npmjs.com/package/mime) table; the
 * scheme, the host, the query and the hash are ignored.
 *
 * The two sources may name one format differently. For `.ico` Payload keeps the type the
 * uploader sent, usually `image/x-icon`, while the table gives `image/vnd.microsoft.icon`.
 *
 * @param value - Upload field value or the document.
 * @returns Lowercase MIME type, or `undefined` for an id, an empty field, or a document neither
 * source gives a type for.
 */
export function mimeTypeOf(value: Relation<UploadDoc & TypeWithID>): string | undefined {
  const doc = populatedRelation(value)
  const declared = doc?.mimeType?.split(";", 1)[0]?.trim().toLowerCase()
  if (declared && !genericMimeTypes.has(declared)) return declared

  // String operations instead of `URL.parse`: Safari before 18 lacks it
  const path = doc?.url
    ?.trim()
    .replace(/^(?:[a-z][a-z\d+.-]*:)?\/\/[^/?#]*/i, "")
    .split(/[?#]/, 1)[0]
  const fileName = path?.slice(path.lastIndexOf("/") + 1)
  const byExtension = fileName?.includes(".") ? mime.getType(fileName) : null
  return byExtension ?? (declared || undefined)
}

/**
 * Checks the MIME type of an uploaded file, as {@link mimeTypeOf} resolves it, against a
 * pattern.
 *
 * A pattern is an exact type (`image/svg+xml`) or a whole top-level type (`image/*`), alone or
 * in an array, case-insensitive. The syntax is that of `upload.mimeTypes` in Payload, the
 * matching is stricter: Payload compares prefixes, so there `image/svg` matches `image/svg+xml`,
 * and treats an empty list as "anything". Here a type matches exactly, an empty list matches
 * nothing, and there is no catch-all pattern. An id, an empty field and a file without a known
 * type never match.
 *
 * @param value - Upload field value or the document.
 * @param pattern - Pattern or list of patterns.
 * @returns `true` when any pattern matches.
 */
export function hasMimeType(
  value: Relation<UploadDoc & TypeWithID>,
  pattern: string | readonly string[]
): boolean {
  const type = mimeTypeOf(value)
  if (type == null) return false

  const patterns = typeof pattern === "string" ? [pattern] : pattern
  return patterns.some(item => {
    const expected = item.trim().toLowerCase()
    return expected.endsWith("/*") ? type.startsWith(expected.slice(0, -1)) : type === expected
  })
}

/**
 * Checks whether an upload field holds a document with a URL, so the file can be linked or
 * shown.
 *
 * Takes the relationship field as is and narrows it to the document: an id or an empty field
 * gives `false`. A blank URL counts as none. The file type is not checked: use
 * {@link renderableImage} for images.
 *
 * @typeParam T - Upload document, mutable or `DeepReadonly`, inferred from the field.
 * @param value - Upload field value or the document.
 * @returns `true` when the value is a document whose `url` is a non-blank string.
 */
export function hasUrl<T extends UploadDoc & TypeWithID>(
  value: T | string | number | null | undefined
): value is UploadWithUrl<T> {
  return Boolean(populatedRelation(value)?.url?.trim())
}

/**
 * Returns an uploaded image that an `<img>` can show.
 *
 * Takes the relationship field as is: an id or an empty field gives `undefined`. A document
 * without a URL gives `undefined` as well. A file of a known type passes when the type is
 * `image/*`, which includes formats browsers do not draw, such as TIFF or PSD. A file of unknown
 * type passes: some files have no stored type and no telling extension.
 *
 * @typeParam T - Upload document, mutable or `DeepReadonly`; the result keeps the type.
 * @param value - Upload field value or the document.
 * @returns The same document with `url` narrowed to `string`, or `undefined`.
 */
export function renderableImage<T extends UploadDoc & TypeWithID>(
  value: T | string | number | null | undefined
): UploadWithUrl<T> | undefined {
  if (!hasUrl(value)) return undefined

  const type = mimeTypeOf(value)
  return type == null || type.startsWith("image/") || genericMimeTypes.has(type) ? value : undefined
}

/**
 * Raster image types that link previews (`og:image`) draw: PNG, JPEG, WebP and GIF. SVG, ICO,
 * AVIF and HEIC are left out.
 *
 * Fits `filterOptions: { mimeType: { in: webRasterMimeTypes } }` on an upload field.
 */
export const webRasterMimeTypes: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]

/**
 * Returns an uploaded image that link previews and `apple-touch-icon` can use: one of
 * {@link webRasterMimeTypes}.
 *
 * Unlike {@link renderableImage}, a file of unknown type does not pass.
 *
 * @typeParam T - Upload document, mutable or `DeepReadonly`; the result keeps the type.
 * @param value - Upload field value or the document.
 * @returns The same document with `url` narrowed to `string`, or `undefined`.
 */
export function webRasterImage<T extends UploadDoc & TypeWithID>(
  value: T | string | number | null | undefined
): UploadWithUrl<T> | undefined {
  const image = renderableImage(value)
  return image != null && hasMimeType(image, webRasterMimeTypes) ? image : undefined
}
