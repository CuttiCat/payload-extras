# @cutticat/payload-extras

Helpers for [Payload CMS](https://payloadcms.com): populated documents and ids of relationship
fields, MIME types and images of upload fields, batch operations and run-once tasks on the KV
store.

## Contents

- [Why](#why)
- [Installation](#installation)
- [Where to use what](#where-to-use-what)
- [Relationships](#relationships)
- [Uploads](#uploads)
- [KV store](#kv-store)
- [Documentation](#documentation)
- [Requirements](#requirements)

## Why

`payload generate:types` types a relationship or upload field as the id, the document or nothing,
depending on `depth`:

```typescript
export interface SiteSetting {
  logo?: (number | null) | Media
  favicon?: (number | null) | Media
  shareImage?: (number | null) | Media
}
```

Every read of such a field starts with `typeof value === "object" ? value.id : value`, and an
upload field also needs checks before it reaches `<img>`: is there a URL, is the file an image at
all, is it SVG (the Next.js image optimizer rejects SVG), will link previews draw it. Payload
stores a real `mimeType` for most files, but some have none or only `application/octet-stream`,
so the extension of `url` has to stand in.

This package keeps those checks in one place, typed from the generated documents:

```typescript
import { relationId, renderableImage, webRasterImage } from "@cutticat/payload-extras"

const icon = renderableImage(settings.favicon)?.url // string | undefined
const ogImage = webRasterImage(settings.shareImage)?.url // PNG, JPEG, WebP or GIF only
const sameAsLogo = relationId(settings.shareImage) === relationId(settings.logo)
```

The package imports only types from `payload`, it adds nothing to the bundle.

## Installation

```bash
pnpm add @cutticat/payload-extras
```

## Where to use what

| Task | Call |
| --- | --- |
| Document of a populated field | `populatedRelation(post.cover)` |
| Narrow the field itself | `if (isPopulatedRelation(post.cover)) post.cover.url` |
| Id whether populated or not | `relationId(post.author)` |
| Ids of a `hasMany` field | `(post.tags ?? []).map(relationId)` |
| Image for `<img>` or `next/image` | `renderableImage(settings.logo)` |
| Image for `og:image` or `apple-touch-icon` | `webRasterImage(settings.shareImage)` |
| Restrict an upload field to such images | `filterOptions: { mimeType: { in: webRasterMimeTypes } }` |
| SVG check, e.g. for `unoptimized` | `hasMimeType(image, "image/svg+xml")` |
| MIME type of a file | `mimeTypeOf(image)` |
| File link, any type | `if (hasUrl(post.file)) post.file.url` |
| Seed once, not again after an editor deletes it | `runOnce(payload.kv, "seed:icons", () => seedIcons(payload))` |
| Delete keys by prefix in `payload.kv` | `deleteKeys(kv, await keysStartingWith(kv, "seed:"))` |
| Type a field in your own props | `Relation<Media>` |
| Id type of a field | `RelationId<Post["author"]>` |
| Type an upload that has a URL | `UploadWithUrl<Media>` |
| Constrain your own generic helper | `<T extends TypeWithID>` from `payload` |

## Relationships

The helpers take the field as Payload types it. The document type is inferred, ids may be numbers
(SQLite, Postgres) or strings (MongoDB, UUID):

```typescript
const cover = populatedRelation(post.cover) // Media | undefined
const authorId = relationId(post.author) // number, the field is required
const tagIds = (post.tags ?? []).map(relationId) // number[]
```

- `isPopulatedRelation(value)` is a type guard: `true` for a document
- `populatedRelation(value)` returns the document, or `undefined` for an id or an empty field
- `relationId(value)` returns the id, or `undefined` only for `null` and `undefined`. Mapping a
  `hasMany` array gives plain ids, without `undefined`

One case the generated types miss: when the target collection has `trash` enabled, Payload
replaces a populated document in the trash with `null`, even inside a `hasMany` array. Its id then
comes out as `undefined`, so filter the ids of such a field: `.map(relationId).filter(id => id
!= null)`.

Polymorphic fields (`relationTo: ["posts", "pages"]`) store `{ relationTo, value }`. The helpers
do not accept them: such a call does not compile.

`DeepReadonly` documents work as they are and keep their type in the result.

## Uploads

All media helpers take the upload field as is: an id or an empty field gives `undefined` or
`false`. `renderableImage` and `webRasterImage` return the same document with `url` narrowed to
`string`, `UploadWithUrl<Media>` in a type annotation. `hasUrl(post.file)` narrows the field itself
the same way, without looking at the file type.

| Helper | Unknown type | Known type |
| --- | --- | --- |
| `renderableImage` | passes | passes when `image/*` |
| `webRasterImage` | rejected | passes when in `webRasterMimeTypes` |
| `hasMimeType` | `false` | matches the pattern |

`renderableImage` lets a file of unknown type through on purpose: some files have no stored type
and no telling extension, and hiding them would hide working images. `application/octet-stream`
counts as unknown. Any known `image/*` type passes too,
including formats browsers do not draw (TIFF, PSD); restrict the upload field with
`upload.mimeTypes` if editors may upload those.

The type comes from `mimeType` (parameters such as `; charset=utf-8` dropped), or, when it is
empty or `application/octet-stream`, from the extension of the `url` path, looked up in the full
[`mime`](https://www.npmjs.com/package/mime) table. The query and the hash are ignored, so
`/api/media/file/logo.SVG?v=2` is `image/svg+xml`. The two sources may disagree on a name: for
`.ico` Payload keeps the type the uploader sent, usually `image/x-icon`, while the table gives
`image/vnd.microsoft.icon`. List both when you match icons:

```typescript
hasMimeType(favicon, ["image/svg+xml", "image/png", "image/x-icon", "image/vnd.microsoft.icon"])
```

Patterns of `hasMimeType` use the syntax of `upload.mimeTypes`: an exact type or `type/*`,
case-insensitive. Matching is stricter than in Payload, which compares prefixes and treats an
empty list as "anything": here `image/svg` does not match `image/svg+xml`, `[]` matches
nothing, and there is no catch-all pattern.

The media helpers accept a document of any collection with an `id`: the generated upload types
have only optional fields, so the type cannot tell an upload from a user. Pass upload fields, a
document without `url` and `mimeType` just gives `undefined` or `false`.

The `mime` table weighs about 11 kB gzipped. The package is marked side-effect free and ships one
file per module, so a client bundle gets the table only when it imports a media helper. Code that
imports only the relationship helpers stays at about 100 bytes (checked with esbuild). Server
components keep everything on the server.

## KV store

`payload.kv` reads, writes and deletes one key at a time, and lists all keys. The helpers take the
store as the first argument and work on many keys:

```typescript
import { deleteKeys, getValues, keysStartingWith, setValues } from "@cutticat/payload-extras"

await setValues(payload.kv, [["seed:icons", true], ["seed:types", true]])
const [icons, types] = await getValues<boolean>(payload.kv, ["seed:icons", "seed:types"])
await deleteKeys(payload.kv, await keysStartingWith(payload.kv, "seed:"))
```

- `setValues`, `getValues` and `deleteKeys` run the operations in parallel, outside a
  transaction, and resolve once all of them finish. The first failure rejects, and the other
  operations may already be done by then
- `getValues` keeps the order of the keys, a missing key gives `undefined`. The value type is not
  checked
- `keysWhere`, `keysStartingWith` and `keysMatching` filter the list of all keys: the adapter has
  no filtered listing, so they read every key. `keysMatching` ignores the `g` and `y` flags

`runOnce` keeps a log of done tasks in the store. A seed wrapped in it runs once per database, and
an editor who deletes the seeded documents does not get them back on the next run:

```typescript
for (const type of contactTypes)
  await runOnce(payload.kv, `seed:contact-types:${type.key}`, () => createContactType(payload, type))
```

The key is set only after the task succeeds. A failed task rejects the call, and the next run tries
again. The result tells whether the task ran: `{ ran: true, result }` with what the task returned,
or `{ ran: false }`. Two calls with one key at the same time may both run the task. The store
writes outside transactions: when the task writes inside one that rolls back later, the key stays
and the task does not run again.

## Documentation

- [Project structure](documents/STRUCTURE.md)
- [Scripts](documents/SCRIPTS.md)
- [Style guide](documents/STYLE_GUIDE.md)
- [Contributing](documents/CONTRIBUTING.md)

## Requirements

- Node.js >= 24.14.0, ESM only
- Payload >= 3.80 < 4 as a peer dependency (checked on 3.80.0 and 3.93.0)
- TypeScript >= 6.0 (checked on 6.0.3 and 7.0.2)
