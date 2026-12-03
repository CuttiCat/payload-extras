import assert from "node:assert/strict"
import { test } from "node:test"
import type { AssertEqual, DeepReadonly } from "@cutticat/types"
import {
  hasMimeType,
  hasUrl,
  mimeTypeOf,
  renderableImage,
  type UploadWithUrl,
  webRasterImage,
  webRasterMimeTypes,
} from "#/media.ts"

// Shapes as `payload generate:types` emits them

type Media = {
  id: number
  alt: string
  url?: string | null
  mimeType?: string | null
  width?: number | null
  sizes?: { thumbnail?: { url?: string | null } }
}
type Settings = { logo?: (number | null) | Media }

let lastId = 0

const settings: Settings = { logo: media({ url: "/logo.png" }) }
const frozenSettings: DeepReadonly<Settings> = settings
const frozenMedia: DeepReadonly<Media> = media({ url: "/a.png" })

test("mimeTypeOf prefers the stored type over the extension", () => {
  assert.equal(mimeTypeOf(media({ url: "/a.svg", mimeType: "image/png" })), "image/png")
  assert.equal(mimeTypeOf(media({ url: "/a.svg", mimeType: " Image/SVG+xml " })), "image/svg+xml")
})

test("mimeTypeOf drops parameters of the stored type", () => {
  assert.equal(
    mimeTypeOf(media({ mimeType: "application/pdf; charset=binary" })),
    "application/pdf"
  )
})

test("mimeTypeOf falls back to the extension of the url path", () => {
  assert.equal(mimeTypeOf(media({ url: "/api/media/file/logo.SVG?v=2#icon" })), "image/svg+xml")
  assert.equal(
    mimeTypeOf(media({ url: "https://cdn.example.com/a/photo.jpg", mimeType: "" })),
    "image/jpeg"
  )
  assert.equal(
    mimeTypeOf(media({ url: "/favicon.ico", mimeType: null })),
    "image/vnd.microsoft.icon"
  )
  assert.equal(mimeTypeOf(media({ url: "/a.avif" })), "image/avif")
  assert.equal(mimeTypeOf(media({ url: "/a.heic" })), "image/heic")
  assert.equal(mimeTypeOf(media({ url: "/a.webp" })), "image/webp")
  assert.equal(mimeTypeOf(media({ url: " /a.png " })), "image/png")
})

test("mimeTypeOf takes the extension over a generic stored type", () => {
  const heic = media({ url: "/a.heic", mimeType: "application/octet-stream" })
  const blob = media({ url: "/file", mimeType: "application/octet-stream" })

  assert.equal(mimeTypeOf(heic), "image/heic")
  assert.equal(mimeTypeOf(media({ url: "/a.png", mimeType: "binary/octet-stream" })), "image/png")
  assert.equal(mimeTypeOf(blob), "application/octet-stream")
  assert.equal(renderableImage(heic), heic)
  assert.equal(renderableImage(blob), blob, "a generic type counts as unknown")
  assert.equal(webRasterImage(blob), undefined)
})

test("mimeTypeOf returns undefined for an id, an empty field and a file of unknown type", () => {
  assert.equal(mimeTypeOf(media({})), undefined)
  assert.equal(mimeTypeOf(7), undefined)
  assert.equal(mimeTypeOf(null), undefined)
  assert.equal(mimeTypeOf(media({ url: "/api/media/file/readme" })), undefined)
  assert.equal(mimeTypeOf(media({ url: "/a.unknown-ext" })), undefined)
  assert.equal(mimeTypeOf(media({ url: "https://cdn.example.com" })), undefined)
  assert.equal(mimeTypeOf(media({ url: "//cdn.example.com?file=a.png" })), undefined)
  assert.equal(mimeTypeOf(media({ url: "foo:" })), undefined)
  assert.equal(mimeTypeOf(media({ url: "", mimeType: " " })), undefined)
  assert.equal(mimeTypeOf(media({ url: "png" })), undefined)
  assert.equal(mimeTypeOf(media({ url: "/files/png" })), undefined)
})

test("hasMimeType matches an exact type, a wildcard and a list", () => {
  const svg = media({ url: "/a.svg" })

  assert.equal(hasMimeType(svg, "image/svg+xml"), true)
  assert.equal(hasMimeType(svg, "image/*"), true)
  assert.equal(hasMimeType(svg, ["image/png", "image/svg+xml"]), true)
  assert.equal(hasMimeType(svg, "image/svg"), false)
  assert.equal(hasMimeType(svg, "video/*"), false)
  assert.equal(hasMimeType(svg, "IMAGE/*"), true)
})

test("hasMimeType matches stricter than Payload upload.mimeTypes", () => {
  const svg = media({ mimeType: "image/svg+xml" })

  assert.equal(hasMimeType(svg, "image/svg"), false)
  assert.equal(hasMimeType(svg, "image"), false)
  assert.equal(hasMimeType(svg, []), false)
})

test("hasMimeType is false for an id, an empty field and a file of unknown type", () => {
  assert.equal(hasMimeType(media({ url: "/file" }), "image/*"), false)
  assert.equal(hasMimeType(7, "image/*"), false)
  assert.equal(hasMimeType(undefined, "image/*"), false)
})

test("hasUrl is true for a document with a non-blank url of any file type", () => {
  assert.equal(hasUrl(media({ url: "/files/report.pdf", mimeType: "application/pdf" })), true)
  assert.equal(hasUrl(media({ url: "  " })), false)
  assert.equal(hasUrl(media({ url: null })), false)
  assert.equal(hasUrl(7), false)
  assert.equal(hasUrl(null), false)
})

test("renderableImage keeps images with a url and drops other files", () => {
  const png = media({ url: "/a.png", mimeType: "image/png" })
  const untyped = media({ url: "/api/media/file/photo" })

  assert.equal(renderableImage(png), png)
  assert.equal(renderableImage(untyped), untyped, "unknown type stays")
  assert.equal(renderableImage(media({ url: "/a.pdf", mimeType: "application/pdf" })), undefined)
  assert.equal(renderableImage(media({ url: "/a.pdf" })), undefined, "known by extension")
  assert.equal(renderableImage(media({ url: "  " })), undefined)
  assert.equal(renderableImage(media({ url: null })), undefined)
})

test("renderableImage passes any known image type, even one browsers do not draw", () => {
  const tiff = media({ url: "/scan.tif" })
  assert.equal(renderableImage(tiff), tiff)
})

test("renderableImage returns undefined for an id or an empty field", () => {
  assert.equal(renderableImage(7), undefined)
  assert.equal(renderableImage(null), undefined)
  assert.equal(renderableImage(undefined), undefined)
})

test("webRasterImage keeps only formats link previews draw", () => {
  const webp = media({ url: "/a.webp", mimeType: "image/webp" })
  const jpg = media({ url: "/api/media/file/photo.jpg" })

  assert.equal(webRasterImage(webp), webp)
  assert.equal(webRasterImage(jpg), jpg)
  assert.equal(webRasterImage(media({ url: "/a.svg", mimeType: "image/svg+xml" })), undefined)
  assert.equal(webRasterImage(media({ url: "/logo.SVG?v=2", mimeType: "" })), undefined)
  assert.equal(webRasterImage(media({ url: "/a.ico", mimeType: "image/x-icon" })), undefined)
  assert.equal(webRasterImage(media({ url: "/a.avif" })), undefined)
  assert.equal(webRasterImage(media({ url: "/api/media/file/photo" })), undefined)
  assert.equal(webRasterImage(7), undefined)
})

test("webRasterMimeTypes lists PNG, JPEG, WebP and GIF", () => {
  assert.deepEqual(webRasterMimeTypes, ["image/png", "image/jpeg", "image/webp", "image/gif"])
})

test("mimeTypeOf, hasMimeType, hasUrl and image helpers reject a polymorphic field", () => {
  const link = { relationTo: "media", value: 7 } as const

  // @ts-expect-error `{ relationTo, value }` has no `id`
  renderableImage(link)
  // @ts-expect-error `{ relationTo, value }` has no `id`
  webRasterImage(link)
  // @ts-expect-error `{ relationTo, value }` has no `id`
  hasUrl(link)
  // @ts-expect-error `{ relationTo, value }` has no `id`
  mimeTypeOf(link)
  // @ts-expect-error `{ relationTo, value }` has no `id`
  hasMimeType(link, "image/*")
  // @ts-expect-error a relation target always has an `id`
  renderableImage({ url: "/a.png" })
})

const logo = renderableImage(settings.logo)
const frozenLogo = renderableImage(frozenSettings.logo)
const frozenImage = webRasterImage(frozenMedia)
const logoUrl = renderableImage(settings.logo)?.url
const frozenLogoType = mimeTypeOf(frozenSettings.logo)
const fileUrl = hasUrl(settings.logo) ? settings.logo.url : undefined
const frozenFileUrl = hasUrl(frozenSettings.logo) ? frozenSettings.logo.url : undefined

export type MediaCases = [
  AssertEqual<typeof logo, UploadWithUrl<Media> | undefined>,
  AssertEqual<typeof frozenLogo, UploadWithUrl<DeepReadonly<Media>> | undefined>,
  AssertEqual<typeof frozenImage, UploadWithUrl<DeepReadonly<Media>> | undefined>,
  AssertEqual<UploadWithUrl<Media>["url"], string>,
  AssertEqual<typeof logoUrl, string | undefined>,
  AssertEqual<typeof frozenLogoType, string | undefined>,
  AssertEqual<typeof fileUrl, string | undefined>,
  AssertEqual<typeof frozenFileUrl, string | undefined>,
]

/**
 * Builds a Media document with a fresh id.
 *
 * @param fields - File fields.
 * @returns The document.
 */
function media(fields: Pick<Media, "url" | "mimeType">): Media {
  return { id: ++lastId, alt: "", ...fields }
}
