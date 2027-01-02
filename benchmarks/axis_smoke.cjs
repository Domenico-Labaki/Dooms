// Run on a disposable Windows desktop via axis_desktop.py smoke path/to/axis.exe.
const {chromium} = require("playwright");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const assert = require("node:assert/strict");
let privateReport, slowImage;
const server = require("node:http").createServer((req,res) => {
  // Keep the first navigation unfinished until the sidebar has rendered.
  if(req.url==="/pending.svg") {
    slowImage=res;
    return;
  }
  res.setHeader("Content-Type","text/html");
  if(req.url==="/session" && !slowImage) {
    return res.end('<title>Axis fixture</title><img src="/pending.svg"><iframe src="/embedded" width="480" height="320"></iframe>');
  }
  if(req.url.startsWith("/report/")) privateReport=req.url;
  if(req.url==="/private") return res.end("<script>fetch('/report/'+(localStorage.getItem('main')||'empty'))</script>");
  res.end(req.url === "/embedded" ? '<video width="400" loop></video>' :
    '<title>Axis fixture</title><iframe src="/embedded" width="480" height="320"></iframe>');
});
const delay = ms => new Promise(r=>setTimeout(r,ms));
async function until(fn) {
  for(let i=0;i<150;i++){const value = await fn(); if(value)return value;await delay(200)}
  throw Error("Timed out waiting for " + fn);
}
const root = fs.mkdtempSync(path.join(os.tmpdir(),"axis-session-"));
const config = path.join(root,"config");
fs.mkdirSync(config);
fs.writeFileSync(path.join(config,"config.json"),JSON.stringify({version:2,onboardingCompleted:true,
  performance:{restoreTabs:true},updates:{autoCheck:false},adblock:{autoUpdateLists:false}}));
const exe = path.resolve(process.argv[2]);
const env = {...process.env, AXIS_PROFILE_DIR:root, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
  "--remote-debugging-port=0 --remote-debugging-address=127.0.0.1 --autoplay-policy=no-user-gesture-required"};
async function run(args, test) {
  const child = spawn(exe,args,{env,stdio:"ignore"});
  const exit=once(child,"exit");
  let browser;
  try {
    const port = await until(()=>{
      assert.equal(child.exitCode,null);
      const file = fs.readdirSync(root,{recursive:true}).find(p=>p.endsWith("DevToolsActivePort"));
      return file && Number(fs.readFileSync(path.join(root,file),"utf8").split("\n")[0]);
    });
    browser=await chromium.connectOverCDP("http://127.0.0.1:"+port,{timeout:10000});
    const page=await until(()=>browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith(url)));
    await test(page,browser);
  } finally {
    child.kill();
    await exit;
    await browser?.close().catch(()=>{});
    await delay(1600);
    for (const f of fs.readdirSync(root,{recursive:true}).filter(p=>p.endsWith("DevToolsActivePort")))fs.unlinkSync(path.join(root,f));
  }
}
let url;
(async()=>{
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  url="http://127.0.0.1:"+server.address().port;
  const empty=path.join(root,"empty");
  fs.mkdirSync(empty);
  const absent=spawn(exe,[url],{env:{...env,WEBVIEW2_BROWSER_EXECUTABLE_FOLDER:empty},stdio:"ignore"});
  const timer=setTimeout(()=>absent.kill(),15000);
  const [code]=await once(absent,"exit");
  clearTimeout(timer);
  assert.equal(code,1);
  console.log("PASS missing WebView2 fails cleanly");
  await run([url+"/session"],async(page,browser)=>{
    await page.evaluate(()=>localStorage.setItem("main","yes"));
    const chrome=await until(async()=>{
      for(const p of browser.contexts().flatMap(c=>c.pages()))if(await p.locator("#axis-player").count())return p;
    });
    const image=await until(()=>slowImage);
    await chrome.locator("#new-tab").waitFor({state:"visible",timeout:5000});
    assert.notEqual(await page.evaluate(()=>document.readyState),"complete");
    image.writeHead(200,{"Content-Type":"image/svg+xml"});
    image.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
    await page.waitForLoadState("load");
    console.log("PASS sidebar starts while a page resource is stalled");
    const frame=await until(()=>page.frames().find(f=>f.url().endsWith("/embedded")));
    await frame.evaluate(async()=>{
      const video=document.querySelector("video");
      video.src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
      video.muted=false;
      await video.play();
    });
    await frame.waitForFunction(()=>document.querySelector("video").currentTime>0);
    console.log("PASS public embedded video playback");
    await page.evaluate(async()=>{
      const context=new AudioContext();
      const osc=context.createOscillator(),dest=context.createMediaStreamDestination(),gain=context.createGain();
      gain.gain.value=0.012;
      osc.connect(gain).connect(dest);
      const audio=document.body.appendChild(new Audio());
      audio.srcObject=dest.stream;
      window.fixture={context,osc};
      osc.start();
      await context.resume();
      await audio.play();
    });
    const card=chrome.locator("#axis-player");
    await delay(2000);
    await chrome.locator('#axis-player[data-kind="video"]').waitFor({timeout:15000});
    console.log("PASS video priority over simultaneous audio");
    await card.locator('[data-icon=more]').click();
    await card.locator('[data-icon=picture]').click({timeout:5000});
    await frame.waitForFunction(()=>!!document.pictureInPictureElement,null,{timeout:6000});
    console.log("PASS picture in picture");
    await frame.evaluate(()=>document.exitPictureInPicture());
    await frame.evaluate(()=>document.querySelector("video").pause());
    await chrome.locator('#axis-player[data-kind="audio"]').waitFor({timeout:12000});
    await card.locator('[data-icon=pause]').click();
    await page.waitForFunction(()=>document.querySelector("audio").paused);
    console.log("PASS audio pause");
    await until(()=>fs.existsSync(path.join(config,"session.json")) && fs.readFileSync(path.join(config,"session.json"),"utf8").includes("/session"));
  });
  await run([], async p=>{assert.ok(p.url().endsWith("/session"));assert.equal(await p.evaluate(()=>localStorage.getItem("main")),"yes");console.log("PASS crash restore")});
  const priv=spawn(exe,["--private",url+"/private"],{env,stdio:"ignore"});
  const end=once(priv,"exit");
  try {
    assert.equal(await until(()=>privateReport),"/report/empty");
    console.log("PASS private storage boundary");
  } finally {
    priv.kill();
    await end;
    await delay(1600);
  }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  server.close();
  await fs.promises.rm(root,{recursive:true,force:true,maxRetries:10,retryDelay:300}).catch(err=>console.warn(err.code));
});
