import type { TypeWithID } from "payload"

/**
 * Value of a Payload relationship or upload field with one target collection: the document
 * when populated, its id at `depth: 0`, or empty.
 *
 * The id type comes from the document. Polymorphic fields (`relationTo` as an array) store
 * `{ relationTo, value }` instead and do not fit this type.
 *
 * @typeParam T - Document of the target collection.
 */
export type Relation<T extends TypeWithID> = T | T["id"] | null | undefined

/**
 * Id that a {@link Relation} value `V` resolves to: the `id` of a document, the id itself, or
 * `undefined` for an empty field. Distributes over unions, so `RelationId<number | Media>` is
 * `number`.
 *
 * @typeParam V - Field value type.
 */
export type RelationId<V> = V extends { id: infer Id }
  ? Id
  : V extends null | undefined
    ? undefined
    : V

/**
 * Checks whether a relationship field holds the populated document rather than its id.
 *
 * Accepts the field as Payload types it (`number | Media | null | undefined`) and narrows it
 * to the document. A polymorphic field (`{ relationTo, value }`) does not compile.
 *
 * @typeParam T - Document of the target collection, inferred from the field.
 * @param value - Field value.
 * @returns `true` when the value is a document.
 */
export function isPopulatedRelation<T extends TypeWithID>(
  value: T | string | number | null | undefined
): value is T {
  return typeof value === "object" && value !== null
}

/**
 * Returns the populated document of a relationship field.
 *
 * @typeParam T - Document of the target collection, inferred from the field.
 * @param value - Field value.
 * @returns The document itself, or `undefined` for an id or an empty field.
 */
export function populatedRelation<T extends TypeWithID>(
  value: T | string | number | null | undefined
): T | undefined {
  return isPopulatedRelation(value) ? value : undefined
}

/**
 * Returns the id a relationship field points at, whether it holds the id or the document.
 *
 * The result is `undefined` only for an empty field, so mapping a `hasMany` array gives plain
 * ids by type: `(post.tags ?? []).map(relationId)` is `number[]`. One exception the generated
 * types do not show: when the target collection has `trash` enabled, Payload replaces a populated
 * document in the trash with `null`, and its id comes out as `undefined`.
 *
 * @typeParam V - Field value type, inferred.
 * @param value - Field value.
 * @returns The id, or `undefined` for `null` and `undefined`.
 */
export function relationId<V extends Relation<TypeWithID>>(value: V): RelationId<V> {
  return (isPopulatedRelation(value) ? value.id : (value ?? undefined)) as RelationId<V>
}
