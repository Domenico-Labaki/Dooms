// Run with node --test tests/media.test.cjs. Exercise the actual page-side script.
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");
const script = readFileSync(require.resolve("../src/app/media.js"), "utf8");

function player(elements, command = "status", metadata = null, pip = true) {
  const navigator = { mediaSession: { metadata } };
  const document = {
    pictureInPictureEnabled: pip, defaultView: { navigator },
    querySelectorAll: selector => selector === "iframe" ? [] : elements,
    images: []
  };
  for (const item of elements) item.ownerDocument = document;
  return JSON.parse(vm.runInNewContext(script.replace("/*ACTION*/", JSON.stringify(command)), { document }));
}
function element(tag) {
  return {
    tagName: tag, paused: false, currentTime: 10, duration: 120, volume: 1, readyState: 4,
    videoWidth: 640, videoHeight: 360, clientWidth: 640,
    pause() { this.paused = true; }
  };
}

test("video wins against simultaneous audio in either order and only it is paused", () => {
  for (const reverse of [true, false]) {
    const audio = element("AUDIO"), video = element("VIDEO");
    const queue = reverse ? [video, audio] : [audio, video];
    const data = player(queue, "toggle");
    assert.equal(data.video, true);
    assert.equal(data.picture, true);
    assert.ok(video.paused && !audio.paused);
  }
});

test("cross-frame ranking prefers active video and respects site restrictions", () => {
  const video = element("VIDEO"), audio = element("AUDIO");
  video.disablePictureInPicture = true;
  const data = player([video]);
  assert.ok(data.rank > player([audio]).rank);
  assert.ok(data.video && !data.picture);
  video.paused = true;
  assert.ok(player([video]).rank < player([audio]).rank);
});

test("a music stream in a video element stays audio and cannot send remote artwork to chrome", () => {
  const track = element("VIDEO");
  track.videoWidth = track.videoHeight = 0;
  const data = player([track], "status", { title: "Track", artwork: [{ src: "https://example.org/image.png" }] });
  assert.equal(data.video, false);
  assert.equal(data.title, "Track");
  assert.equal(data.artwork, "");
});

test("WebKit presentation mode, mute and site restrictions", () => {
  const v = element("VIDEO");
  v.webkitSupportsPresentationMode = mode => mode === "picture-in-picture";
  v.webkitSetPresentationMode = mode => { v.webkitPresentationMode = mode; };
  assert.equal(player([v], "picture", null, false).floating, true);
  assert.equal(player([v], "picture", null, false).floating, false);
  v.disablePictureInPicture = true;
  assert.equal(player([v], "picture", null, false).picture, false);
  assert.equal(player([v], "mute").volume, 0);
  assert.equal(player([v], "unmute").volume, 1);
});
