(function(root){
 function textSlides(text){return text.replace(/\r\n?/g,'\n').split(/\n(?:[^\S\n]*\n)+/).map(block=>block.trim()).filter(Boolean);}
 function lyricSlides(text){return textSlides(text).flatMap(block=>{
  // A blank line is an intentional verse boundary; preserve short verses as written.
  const lines=block.split('\n').map(line=>line.trim()).filter(Boolean),pages=[];
  let offset=0,remaining=Math.ceil(lines.length/5);
  while(remaining){const size=Math.ceil((lines.length-offset)/remaining);pages.push(lines.slice(offset,offset+size).join('\n'));offset+=size;remaining--;}
  return pages;
 });}
 function validateBible(data){if(!data||typeof data.translation!=='string'||!data.translation.trim()||!Array.isArray(data.verses)||!data.verses.length)throw Error('Expected translation and a nonempty verses array');const seen=new Set();for(const v of data.verses){if(typeof v.book!=='string'||!v.book.trim()||!Number.isInteger(v.chapter)||v.chapter<1||!Number.isInteger(v.verse)||v.verse<1||typeof v.text!=='string'||!v.text.trim()||v.text.length>4000)throw Error('Each verse needs book, chapter, verse and text');const key=`${v.book.toLowerCase()}|${v.chapter}|${v.verse}`;if(seen.has(key))throw Error('Duplicate verse: '+v.book+' '+v.chapter+':'+v.verse);seen.add(key);}return data;}
 function searchBible(data,q){q=q.trim();const ref=q.match(/^(.+?)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/);if(ref){const [,book,ch,from,to]=ref;const start=from?+from:1,end=to?+to:from?+from:Infinity;return data.verses.filter(v=>v.book.toLowerCase().replace(/^psalms$/,'psalm')===book.toLowerCase().replace(/^psalms$/,'psalm')&&v.chapter===+ch&&v.verse>=start&&v.verse<=end).sort((a,b)=>a.verse-b.verse);}return q?data.verses.filter(v=>v.text.toLowerCase().includes(q.toLowerCase())).slice(0,100):[];}
 const api={textSlides,lyricSlides,validateBible,searchBible};if(typeof module!=='undefined')module.exports=api;else root.Model=api;
})(globalThis);
