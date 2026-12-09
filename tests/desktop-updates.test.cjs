'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{newer,selectAsset,checkRelease}=require('../desktop/updates.cjs');
test('desktop updates compare full semantic versions and never downgrade',()=>{assert.equal(newer('0.4.0','0.3.0'),true);assert.equal(newer('0.10.0','0.4.0'),true);assert.equal(newer('0.4.1','0.4.0'),true);assert.equal(newer('0.4.0','0.4.0'),false);assert.equal(newer('0.3.0','0.4.0'),false);assert.throws(()=>newer('latest','0.4.0'));});
test('desktop update links must match the exact official version and platform installer',()=>{const release={version:'0.4.0',files:[{url:'https://github.com/JasKay/Axiom/releases/download/v0.4.0/Axiom-0.4.0-win-x64.exe'},{url:'https://github.com/JasKay/Axiom/releases/download/v0.4.0/Axiom-0.4.0-mac-arm64.dmg'},{url:'https://evil.example/update.exe'}]};assert.equal(selectAsset(release,'win32','x64'),release.files[0].url);assert.equal(selectAsset(release,'darwin','arm64'),release.files[1].url);assert.equal(selectAsset(release,'darwin','x64'),null);assert.equal(selectAsset({version:'0.5.0',files:release.files},'win32','x64'),null);});
test('update checks report availability, tolerate an older website manifest and handle unavailable installers',async()=>{let release={version:'0.5.0',files:[{url:'https://github.com/JasKay/Axiom/releases/download/v0.5.0/Axiom-0.5.0-win-x64.exe'}]};const options={currentVersion:'0.4.0',platform:'win32',arch:'x64',fetch:async()=>({ok:true,json:async()=>release})};const result=await checkRelease(options);assert.equal(result.available,true);assert.equal(result.url,release.files[0].url);release={version:'0.3.0',files:[]};assert.equal((await checkRelease(options)).available,false);release={version:'0.5.0',files:[]};await assert.rejects(()=>checkRelease(options),/No installer/);await assert.rejects(()=>checkRelease({...options,fetch:async()=>({ok:false})}),/Unable to check/);});

test('new stable GitHub releases are detected independently of the homepage version',async()=>{let calls=0;const result=await checkRelease({currentVersion:'0.4.0',platform:'win32',arch:'x64',fetch:async url=>{calls++;assert.match(url,/api.github.com/);return {ok:true,json:async()=>({tag_name:'v0.5.0',draft:false,prerelease:false,assets:[{browser_download_url:'https://github.com/JasKay/Axiom/releases/download/v0.5.0/Axiom-0.5.0-win-x64.exe'}]})};}});assert.equal(calls,1);assert.equal(result.available,true);assert.equal(result.latestVersion,'0.5.0');});

test('bundled desktop download links match the packaged app version and available targets',()=>{
 const version=require('../desktop/package.json').version,manifest=require('../desktop/app/downloads.json');
 assert.equal(manifest.version,version);
 const base='https://github.com/JasKay/Axiom/releases/download/v'+version+'/Axiom-'+version+'-';
 assert.deepEqual(new Set(manifest.files.map(file=>file.url)),
   new Set(['mac-arm64.dmg','mac-x64.dmg','win-x64.exe','win-x64.zip'].map(target=>base+target)));
 assert.equal(manifest.files.length,4);
});
