// Optional offline interface checks. Run at the project root with Playwright and Edge installed.
const pw = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert").strict;
const ui = process.env.AXIS_UI_ROOT || "ui";
const read = file => fs.readFileSync(file, "utf8");
fs.mkdirSync("target/axis-checks", {recursive:true});
(async()=>{
const browser=await pw.chromium.launch({channel:'msedge',headless:true});
try{
const page=await browser.newPage({viewport:{width:1060,height:700}});
page.setDefaultTimeout(3000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const combined=!read(ui+'/chrome/index.html').includes('/i18n.js');
await page.route('**/*',r=>{
const url = new URL(r.request().url());
if(url.origin !== "https://axis.chrome") return r.abort();
const path=url.pathname;
try{
if(path==='/i18n.js'||(combined&&path==='/app.js'))return r.fulfill({contentType:'application/javascript',body:'window.MB_I18N='+read('ui/locales/en.json')+';window.MB_META={language:"en",appName:"Axis",scheme:"axis"};window.sent=[];window.ipc={postMessage:m=>sent.push(JSON.parse(m))};'+(combined?read(ui+'/chrome/app.js'):'')});
if(path==='/')return r.fulfill({contentType:'text/html',body:read(ui+'/chrome/index.html').replace('<!-- marks -->',['ship-mark','ship-mark-small'].map(id=>'<symbol id="'+id+'" viewBox="0 0 100 100"><g transform="rotate(27 50 50)" fill="currentColor"><path d="M39 25C-8 29-8 71 39 75V63C10 60 10 40 39 37ZM61 25C108 29 108 71 61 75V63C90 60 90 40 61 37Z"/><rect x="44" y="2" width="12" height="96" rx="6"/></g></symbol>').join(''))});
const file=(path.startsWith('/shared')?ui:path.startsWith('/assets')?'':ui+'/chrome')+path;
return fs.existsSync(file)?r.fulfill({path:file}):r.abort()
}catch(e){console.log(e);return r.abort()}
});
await page.goto("https://axis.chrome/");
await page.evaluate(()=>{
const spaces=['University','Development','Personal'].map((name,i)=>({name,id:i+1,icon:['study','code','home'][i],accent:'#8ba9ff',icons:{1:'book'},expanded:[1],scroll:0}));
const tabs=['Moodle','University portal','New tab','Lecture 7.pdf','Assignment 3'].map((title,i)=>({title,url:i===2?'axis://newtab':'https://example.org/'+i,id:i+1,pinned:i<2,state:i===2?'active':'background',groupId:i>2?1:null}));
const appearance={layout:'sidebarLeft',resolvedTheme:'default-dark',accentColor:'#8ba9ff',motion:'smooth',bookmarksBarMode:'never',toolbarButtons:{tabSearch:false,privateWindow:false,timeMachine:false,stats:false,downloads:true}};
const bookmarksBar=['Algorithms','Network systems'].map(title=>({title,url:'https://example.org/'+title,folderId:1}));
const folders=['Courses','Research','Resources'].map((name,i)=>({id:i+1,name}));
const favorites=['Wikipedia','GitHub','YouTube','Hacker News'].map((title,i)=>({title,url:'https://example.org/'+i,favicon:'/assets/ql/'+['wikipedia','github','youtube','hackernews'][i]+'.svg'}));
const ntp={prefs:{page:'custom',backgroundMode:'solid',showBrand:true,showSearch:true,showLinks:false},engines:[{name:'Google',engine:'google',on:true}],quickLinks:favorites};
window.s={appearance,customWindowControls:true,chromeHeight:44,sidebarWidth:224,spaces,spaceId:1,tabs,activeId:3,groups:[{name:'Computer Networks',id:1,color:'gray'}],bookmarksBar,folders,favorites,newTab:ntp,downloads:{visible:true,active:0},url:'axis://newtab',security:'internal'};
// Start with a website, then exercise the first and subsequent New Tab renders.
const topBar = document.getElementById("top");
const originalScroll = Element.prototype.scrollIntoView;
let synchronousScroll = false;
Element.prototype.scrollIntoView = function () { synchronousScroll = true; };
Object.defineProperty(topBar, "offsetHeight", {configurable:true, get() { throw Error("Forced initial toolbar layout"); }});
window.mb.update({...s,newTab:null,url:tabs[0].url,activeId:1,security:"secure"});
delete topBar.offsetHeight;
Element.prototype.scrollIntoView = originalScroll;
if (synchronousScroll) throw Error("Initial scroll must wait for the first frame");
if (window.mbNtp || document.getElementById("axis-hills")) throw Error("New Tab initialized on a website");
window.mb.update(s);
const first = window.mbNtp;
if (!first || document.getElementById("ntp-query").hidden) throw Error("New Tab did not initialize");
window.mb.update(s);
if (document.querySelectorAll("#axis-hills use").length !== 63) throw Error("New Tab artwork missing or duplicated");
if (window.mbNtp !== first) throw Error("New Tab initialized twice");
});
await page.waitForTimeout(300);
if (combined) {
  const icons = await page.locator("#axis-favorites img").evaluateAll(list =>
    list.filter(i => i.src.startsWith("data:image/svg+xml;base64,") && i.naturalWidth).length);
  assert.equal(icons, 4);
}
await page.screenshot({path:'target/axis-checks/chrome.png'});
assert.equal(await page.locator("#axis-caption").count(),0);
await page.evaluate(()=>{MB.meta.keys={"tab-1":"Ctrl+1","tab-2":"Ctrl+2","tab-3":"Ctrl+3","tab-4":"Ctrl+4","new-tab":"Ctrl+T","open-settings":"Ctrl+,","back":"Alt+Left","focus-address-bar":"Ctrl+L","open-downloads":"Ctrl+J","toggle-sidebar":"Ctrl+B","close-tab":"Ctrl+W","reload":"Ctrl+R"}});
await page.keyboard.down("Control");
async function numberedTabs() {
  return page.locator(".ax-keycap[data-tab-id]").evaluateAll(list=>list.map(el=>[el.dataset.tabId,el.textContent]));
}
assert.deepEqual(await numberedTabs(),[["3","1"],["4","2"],["5","3"]]);
const hints=await page.locator(".ax-keycap").allTextContents();
assert(hints.includes("T") && hints.includes(","),JSON.stringify(hints));
for (const [control,key] of [["#new-tab","T"],["#address","L"],["#settings",","]]) {
  // A layout refresh can replace every keycap between two Playwright calls.
  const [button,badge]=await page.evaluate(([selector,key])=>{
    const hint=[...document.querySelectorAll(".ax-keycap")].find(el=>el.textContent===key);
    return [document.querySelector(selector),hint].map(el=>el.getBoundingClientRect().toJSON());
  },[control,key]);
  if (button.width>80) {
    assert(Math.abs(button.y+button.height/2-badge.y-badge.height/2)<1);
    assert(Math.abs(button.x+button.width-badge.x-badge.width-7)<1);
  } else {
    assert(badge.y+badge.height>button.y+button.height);
  }
}
assert.equal(await page.locator("#ntp-kbd").textContent(),"K");
await page.screenshot({path:"target/axis-checks/hints.png"});
await page.keyboard.up("Control");
assert.equal(await page.locator(".ax-keycap").count(),0);
await page.mouse.move(600,400);
await page.keyboard.down("Control");
const tabY=async()=> (await page.locator("#sidebar .tab").first().boundingBox()).y;
const startY=await tabY();
async function checkHint() {
  const r=await page.locator("#sidebar-toggle").boundingBox();
  const badge=await page.locator(".ax-keycap").filter({hasText:/^B$/}).boundingBox();
  assert(Math.abs(badge.x+badge.width-r.x-r.width-2)<1);
}
await page.evaluate(()=>{s.sidebarWidth=48;Object.assign(s.appearance,{sidebarWidth:224,sidebarCollapsed:true,hoverExpandSidebar:true});mb.update(s)});
await page.waitForTimeout(350);
await checkHint();
assert.equal(await tabY(),startY);
assert.equal(await page.locator("#axis-switch button:visible").count(),1);
const closeHint=await page.locator(".ax-keycap").filter({hasText:/^W$/}).boundingBox();
assert(closeHint.x+closeHint.width<=48);
const firstNumber=await page.locator('.ax-keycap[data-tab-id="3"]').boundingBox();
assert(firstNumber.x+firstNumber.width<=closeHint.x);
assert.deepEqual(await numberedTabs(),[["3","1"],["4","2"],["5","3"]]);
assert(await page.locator("#axis-orbit").isVisible());
await page.screenshot({path:"target/axis-checks/rail.png"});
await page.mouse.move(10,230);
await page.waitForSelector("html[data-sidebar-open]");
await page.waitForTimeout(350);
await checkHint();
assert.equal(await tabY(),startY);
assert.equal(await page.locator("#axis-switch button:visible").count(),3);
assert(await page.locator("#axis-name").isVisible());
await page.screenshot({path:"target/axis-checks/hover.png"});
await page.mouse.move(600,400);
await page.waitForSelector("html[data-sidebar-open]",{state:"detached"});
await page.evaluate(()=>{s.sidebarWidth=224;s.appearance.sidebarCollapsed=false;mb.update(s)});
await page.waitForTimeout(300);
await checkHint();
await page.keyboard.up("Control");
const first=await page.locator('#axis-switch').boundingBox();
await page.locator('[data-folder="1"]').focus();
await page.keyboard.press("Enter");
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='space').at(-1))).edit.expanded,false);
await page.evaluate(()=>{s.spaces[0].expanded=[]; mb.update(s)});
assert.equal(await page.locator('.ax-link').count(),0);
assert.deepEqual(first,await page.locator('#axis-switch').boundingBox());
await page.locator('.ax-folder button').first().click();
assert.equal(await page.locator(".ax-icons button").count(),60);
await page.locator('.ax-icons button').nth(3).click();
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='space').at(-1))).edit.icon,'home');
await page.locator('#axis-switch button').nth(1).click();
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='space').at(-1))).edit.to,2);
await page.emulateMedia({reducedMotion:'reduce'});
await page.evaluate(()=>{s.appearance.resolvedTheme='clean-light';s.spaceId=2;s.spaces[1].name='Development';s.folders[1].name='Long folder name'.repeat(14);mb.update(s)});
await page.locator('#axis-details button').click();
assert.equal(await page.locator('#axis-edit').evaluate(el=>getComputedStyle(el).animationName),'none');
await page.screenshot({path:'target/axis-checks/chrome2.png'});
const removeSpace=page.getByRole('button',{name:'Delete Space',exact:true});
await removeSpace.click();
assert.equal(await page.locator('#axis-edit select option').count(),3);
assert.match(await page.locator('#axis-edit').innerText(),/5 tabs.*2 bookmarks.*3 folders/);
await page.screenshot({path:'target/axis-checks/delete-space.png'});
await page.getByRole('button',{name:'Cancel',exact:true}).click();
await removeSpace.click();
await page.locator('#axis-edit select').selectOption("3");
await page.getByRole('button',{name:'Move & delete'}).click();
assert.deepEqual((await page.evaluate(()=>sent.filter(e=>e.cmd==='space').at(-1))).edit,
  {action:'delete',destination:3,tabs:5,folders:3,bookmarks:2});
await page.getByRole('button',{name:'Cancel',exact:true}).click();
await removeSpace.click();
await page.locator('#axis-edit select').selectOption("");
await page.getByRole('button',{name:'Delete forever'}).click();
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='space').at(-1))).edit.destination,null);
await page.getByRole('button',{name:'Cancel',exact:true}).click();
await page.keyboard.press('Escape');
assert.equal(await page.locator('#axis-edit').isVisible(),false);
await page.locator('#axis-chat').click();
await page.locator('#axis-assistant textarea').fill("assignment details");
await page.getByRole("button",{name:"Float",exact:true}).click();
assert.equal(await page.locator('#axis-assistant textarea').inputValue(),"assignment details");
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='assistant').at(-1))).request.floating,true);
await page.screenshot({path:'target/axis-checks/chrome3.png'});
await page.locator('#axis-assistant textarea').press("Enter");
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='assistant').at(-1))).request.tabs.length,0);
await page.evaluate(()=>{window.axisAssistant.event(2,{state:'working',text:'assignment details'});window.axisAssistant.event(2,{state:'done',text:'<script>alert()</script>'})});
assert.equal(await page.locator('.ax-history script').count(),0);
await page.getByText("Public research",{exact:true}).click();
await page.getByLabel("Public page URL").fill("https://example.org/about");
await page.getByRole('button',{name:'Read',exact:true}).click();
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='assistant').at(-1))).request.action,"research");
await page.evaluate(()=>window.axisAssistant.event(2,{state:'article',url:'https://example.org/about',text:'<img onerror=alert(1)>hey'}));
assert.equal(await page.locator('.ax-research img').count(),0);
await page.locator('.ax-research input[type=checkbox]').check();
await page.locator('#axis-assistant textarea').fill("Question");
await page.locator('#axis-assistant textarea').press("Enter");
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='assistant').at(-1))).request.research,true);
await page.evaluate(()=>window.axisAssistant.event(2,{state:'review',task:17,pages:[{site:'example.org',text:'Check'}]}));
await page.getByRole("button",{name:"Allow once",exact:true}).click();
assert.equal((await page.evaluate(()=>sent.filter(e=>e.cmd==='assistant').at(-1))).request.task,17);
assert.deepEqual(errors, []);
// Exercise the actual bundled YouTube rules against synthetic player payloads.
// Every page is intercepted locally. No external site is contacted.
const source=read("src/video_ads.rs");
const snippet=key=>source.split("const "+key+': &str = r#"')[1].split('"#;')[0];
const simulated=async (host,paused=[])=>{
  const video=await browser.newPage();
  try {
    await video.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<!doctype html><title>Offline player fixture</title>"}));
    await video.goto("https://"+host+"/");
    await video.addScriptTag({content:"("+snippet("TAKE_OUT")+")('_test',("+snippet("WORKS_HERE")+")("+JSON.stringify(paused)+"));"});
    return await video.evaluate(async()=>{
      const input='{"title":"Lecture","adSlots":[1],"playerAds":[2],"adPlacements":[3]}';
      const json=await new Response(input).json();
      const initial=JSON.parse(input);
      window.ytInitialPlayerResponse={title:"Lecture",adSlots:[4]};
      const shorts=JSON.parse('{"entries":[{"id":1},{"id":2,"command":{"reelWatchEndpoint":{"adClientParams":{"isAd":true}}}}]}');
      return [json.title,"playerAds" in json,"adPlacements" in initial,"adSlots" in window.ytInitialPlayerResponse,shorts.entries.length];
    });
  } finally {await video.close()}
};
assert.deepEqual(await simulated("www.youtube.com"),["Lecture",false,false,false,1]);
assert.deepEqual(await simulated("www.youtube.com",["youtube.com"]),["Lecture",true,true,true,2]);
assert.deepEqual(await simulated("video.example.org"),["Lecture",true,true,true,2]);
console.log("PASS browser UI, disclosure review and offline video filtering");
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
