import assert from "node:assert/strict"
import { test } from "node:test"
import type { AssertEqual, DeepReadonly } from "@cutticat/types"
import {
  isPopulatedRelation,
  populatedRelation,
  type Relation,
  type RelationId,
  relationId,
} from "#/relations.ts"

// Shapes as `payload generate:types` emits them

type Media = { id: number; url?: string | null; alt?: string | null }
type Tag = { id: string; title: string }
type Post = {
  id: number
  cover?: (number | null) | Media
  tag?: (string | null) | Tag
  related?: (number | Post)[] | null
  owner: number | Media
  link?: { relationTo: "media"; value: number | Media } | null
}

const media: Media = { id: 7, url: "/a.png" }
const tag: Tag = { id: "4f1c", title: "News" }
const post: Post = {
  id: 1,
  cover: media,
  tag: "4f1c",
  related: [2],
  owner: 7,
  link: { relationTo: "media", value: 7 },
}
const frozen: DeepReadonly<Post> = post
// `as` keeps the declared type: an annotated literal would narrow to `number`
const annotated = 7 as Relation<Media>

test("isPopulatedRelation tells a document from an id or an empty field", () => {
  assert.equal(isPopulatedRelation(media), true)
  assert.equal(isPopulatedRelation(7), false)
  assert.equal(isPopulatedRelation("4f1c"), false)
  assert.equal(isPopulatedRelation(null), false)
  assert.equal(isPopulatedRelation(undefined), false)
})

test("populatedRelation returns the document and drops ids and empty fields", () => {
  assert.equal(populatedRelation(media), media)
  assert.equal(populatedRelation(7), undefined)
  assert.equal(populatedRelation(null), undefined)
})

test("relationId returns the id from a document or the id itself", () => {
  assert.equal(relationId(media), 7)
  assert.equal(relationId(7), 7)
  assert.equal(relationId(tag), "4f1c")
  assert.equal(relationId("4f1c"), "4f1c")
  assert.equal(relationId(0), 0)
})

test("relationId returns undefined for an empty field", () => {
  assert.equal(relationId(null), undefined)
  assert.equal(relationId(undefined), undefined)
})

test("relationId maps a hasMany array of mixed ids and documents", () => {
  assert.deepEqual([3, { id: 5 }, 8].map(relationId), [3, 5, 8])
})

test("relationId, populatedRelation and isPopulatedRelation reject a polymorphic field", () => {
  const link = { relationTo: "media", value: 7 } as const

  // @ts-expect-error `{ relationTo, value }` has no `id`
  isPopulatedRelation(link)
  // @ts-expect-error `{ relationTo, value }` has no `id`
  populatedRelation(link)
  // @ts-expect-error `{ relationTo, value }` has no `id`
  relationId(link)
})

const cover = populatedRelation(post.cover)
const frozenCover = populatedRelation(frozen.cover)
const annotatedCover = populatedRelation(annotated)
const tagDoc = populatedRelation(post.tag)
const coverId = relationId(post.cover)
const ownerId = relationId(post.owner)
const tagId = relationId(post.tag)
const annotatedId = relationId(annotated)
const narrowed = isPopulatedRelation(post.cover) ? post.cover : undefined
const relatedIds = (post.related ?? []).map(relationId)
const frozenRelatedIds = (frozen.related ?? []).map(relationId)

export type RelationIdCases = [
  AssertEqual<RelationId<Media>, number>,
  AssertEqual<RelationId<number | Media>, number>,
  AssertEqual<RelationId<number | Media | null | undefined>, number | undefined>,
  AssertEqual<RelationId<string | Tag | null>, string | undefined>,
  AssertEqual<RelationId<null>, undefined>,
]

export type RelationCases = [
  AssertEqual<Relation<Media>, Media | number | null | undefined>,
  AssertEqual<Relation<Tag>, Tag | string | null | undefined>,
  AssertEqual<typeof cover, Media | undefined>,
  AssertEqual<typeof frozenCover, DeepReadonly<Media> | undefined>,
  AssertEqual<typeof annotatedCover, Media | undefined>,
  AssertEqual<typeof tagDoc, Tag | undefined>,
  AssertEqual<typeof coverId, number | undefined>,
  AssertEqual<typeof ownerId, number>,
  AssertEqual<typeof tagId, string | undefined>,
  AssertEqual<typeof annotatedId, number | undefined>,
  AssertEqual<typeof relatedIds, number[]>,
  AssertEqual<typeof frozenRelatedIds, number[]>,
  AssertEqual<typeof narrowed, Media | undefined>,
]
