const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
test("Montserrat is self-hosted with Thin weight and all declared font assets",()=>{
 const css=fs.readFileSync(path.join(root,"app/fonts.css"),"utf8");
 const faces=[...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(match=>match[1]);
 assert.equal(faces.length,11);
 const montserrat=faces.filter(face=>/font-family:\s*'Montserrat Variable'/.test(face));
 assert.equal(montserrat.length,10);
 const wordmark=faces.find(face=>/font-family:\s*'Bodoni Moda Variable'/.test(face));
 assert.ok(wordmark);
 assert.match(wordmark,/src:\s*url\(\.\/fonts\/bodoni-moda-latin-standard-normal\.woff2\)/);
 assert.equal(fs.readFileSync(path.join(root,"app/fonts/bodoni-moda-latin-standard-normal.woff2")).subarray(0,4).toString(),"wOF2");
 assert.ok(fs.existsSync(path.join(root,"public/fonts/OFL-Bodoni-Moda.txt")));
 for(const face of montserrat){
  assert.match(face,/font-family:\s*'Montserrat Variable'/);
  assert.match(face,/font-weight:\s*100 900/);
  const src=face.match(/url\(\.\/fonts\/([^)]*\.woff2)\)/)?.[1];
  assert.ok(src,"Expected a local WOFF2 source");
  const data=fs.readFileSync(path.join(root,"app/fonts",src));
  assert.equal(data.subarray(0,4).toString(),"wOF2");
 }
 assert.match(fs.readFileSync(path.join(root,"app/layout.tsx"),"utf8"),/import "\.\/fonts\.css"/);
 assert.match(fs.readFileSync(path.join(root,"app/globals.css"),"utf8"),/--eezy-font:"Montserrat Variable"/);
 assert.ok(fs.existsSync(path.join(root,"public/fonts/OFL-Montserrat.txt")));
});

