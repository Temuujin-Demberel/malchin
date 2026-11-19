/** Sellers owns the sellers table and the public visibility policy. */
const columns='id,name,initials,location,bio,is_sample AS isSample';
// Published read contract for in-process catalog joins. Fixed SQL, never user input.
// Only public fields/rows cross this boundary; consumers do not know the table schema.
export const publicSellerReadModel=`(SELECT ${columns} FROM sellers WHERE is_public=1)`;
export function sellerRepository(db){return {
 async get(id){return db.prepare(`SELECT * FROM ${publicSellerReadModel} WHERE id=?`).bind(id).first()},
 async list({cursor,limit}){return (await db.prepare(`SELECT * FROM ${publicSellerReadModel} WHERE id>? ORDER BY id LIMIT ?`).bind(cursor,limit).all()).results},
}}
