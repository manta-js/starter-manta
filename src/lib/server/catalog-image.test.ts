import test from "node:test"
import assert from "node:assert/strict"
import { staticImageTarget, boundedImage } from "./catalog-image.ts"
import { productImage } from "./mapping.ts"
const backend="http://127.0.0.1:19000"
test("native local image paths stay behind the storefront origin, preserving nested names, spaces and versions",()=>{
 const image=productImage(backend+"/static/catalog/my%20photo.webp?v=2",backend)
 const url=new URL(image,"https://shop.example.test")
 assert.equal(url.pathname,"/api/catalog-image")
 const target=staticImageTarget(url.searchParams.get("path"),backend)
 assert.ok(target)
 assert.equal(target.href,backend+"/static/catalog/my%20photo.webp?v=2")
 assert.equal(productImage("/static/new.webp",backend),"/api/catalog-image?path=%2Fstatic%2Fnew.webp")
})
test("merchant CDN images and local storefront assets retain their complete location; missing images remain explicit",()=>{
 assert.equal(productImage("https://cdn.example.test/catalog/new.png?w=600",backend),"https://cdn.example.test/catalog/new.png?w=600")
 assert.equal(productImage("/media/merchant.webp",backend),"/media/merchant.webp")
 for(const value of ["","javascript:invalid","https://user:password@cdn.example.test/image.png"])assert.equal(productImage(value,backend),"")
})
test("the public image route accepts only static paths on its configured backend",()=>{
 for(const value of [null,"https://other.example.test/a.png","//other.example.test/a.png","/admin/users","/static/../admin/users","/static/a%2fb.png","/static/a\\b.png","/static/%00.png","/static/a.png#fragment"])assert.equal(staticImageTarget(value,backend),null,String(value))
 const target=staticImageTarget("/static/a.png",backend)
 assert.ok(target)
 assert.equal(target.origin,backend)
})
test("image transport rejects non-images and enforces the limit with or without a length header",async()=>{
 assert.equal(await boundedImage(new Response("html",{headers:{"content-type":"text/html"}})),null)
 assert.equal(await boundedImage(new Response("large",{headers:{"content-type":"image/png","content-length":"999"}}),4),null)
 assert.equal(await boundedImage(new Response("large",{headers:{"content-type":"image/png"}}),4),null)
 const bytes=await boundedImage(new Response(new Uint8Array([1,2,3]),{headers:{"content-type":"image/webp"}}),4)
 assert.ok(bytes)
 assert.deepEqual([...bytes],[1,2,3])
})
