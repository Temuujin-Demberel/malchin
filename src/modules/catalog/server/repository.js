import {publicSellerReadModel} from '../../sellers/server/index.js';
/** Catalog owns products. Sellers publishes the only allowed cross-module read model. */
const columns=`p.id,p.seller_id AS sellerId,p.title,p.price,p.weight,p.category,p.image,p.note,
 p.is_sample AS isSample,s.name AS seller,s.initials,COALESCE(NULLIF(p.locality,''),s.location) AS location,s.isSample AS sellerIsSample`;
const source=`FROM products p JOIN ${publicSellerReadModel} s ON s.id=p.seller_id WHERE p.status='published' AND p.moderated=0`;
export function productRepository(db){return {
 async get(id){return db.prepare(`SELECT ${columns} ${source} AND p.id=?`).bind(id).first()},
 async list({cursor,limit}){return (await db.prepare(`SELECT ${columns} ${source} AND p.id>? ORDER BY p.id LIMIT ?`).bind(cursor,limit).all()).results},
}}
