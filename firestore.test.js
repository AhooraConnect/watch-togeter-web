const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";
const CHARLIE_UID = "charlie_789";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function buildRoomPayload(ownerId, title = "film-night") {
  const now = new Date(Date.now() - 1000);
  return {
    ownerId,
    title,
    sourceUrl: "",
    sourceTitle: "",
    sourceType: "NONE",
    playing: false,
    timeMs: 0,
    lastActionBy: "Alice",
    lastActionText: "Created room",
    memberUids: [ownerId],
    memberNames: ["Alice"],
    memberCount: 1,
    createdAt: now,
    updatedAt: now,
  };
}

test("Unauthenticated user: denied from users, rooms, and messages", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(unauthDb.collection("rooms").doc("film-night").get());
  await assertFails(unauthDb.collection("rooms").get());
  await assertFails(
    unauthDb.collection("rooms").doc("film-night").set(buildRoomPayload(ALICE_UID))
  );
});

test("UserProfile: owner can create and update; cross-user read/write fails", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 1000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      nickname: "Alice",
      languageCode: "en",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      nickname: "AliceCinema",
      languageCode: "fa",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).update({
      nickname: "Hacked",
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Room lifecycle: create, join, sync playback, leave, and reject shadow/unfiltered access", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const charlieDb = testEnv.authenticatedContext(CHARLIE_UID).firestore();

  // Alice creates room
  await assertSucceeds(
    aliceDb.collection("rooms").doc("film-night").set(buildRoomPayload(ALICE_UID))
  );

  // Reject ghost field on create
  await assertFails(
    aliceDb.collection("rooms").doc("bad-room").set({
      ...buildRoomPayload(ALICE_UID, "bad-room"),
      id: "bad-room",
    })
  );

  // Filtered list query succeeds for member Alice; unfiltered query fails
  await assertSucceeds(
    aliceDb.collection("rooms").where("memberUids", "array-contains", ALICE_UID).get()
  );
  await assertFails(aliceDb.collection("rooms").get());

  // Non-member Charlie cannot sync playback
  await assertFails(
    charlieDb.collection("rooms").doc("film-night").update({
      playing: true,
      timeMs: 12000,
      lastActionBy: "Charlie",
      lastActionText: "Hijack",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Bob joins the room
  await assertSucceeds(
    bobDb.collection("rooms").doc("film-night").update({
      memberUids: [ALICE_UID, BOB_UID],
      memberNames: ["Alice", "Bob"],
      memberCount: 2,
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Bob updates source URL and playback sync
  await assertSucceeds(
    bobDb.collection("rooms").doc("film-night").update({
      sourceUrl: "https://example.com/movie.mp4",
      sourceTitle: "movie.mp4",
      sourceType: "URL",
      playing: true,
      timeMs: 45000,
      lastActionBy: "Bob",
      lastActionText: "Played at 00:45",
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Reject immutable ownerId or future timestamp
  await assertFails(
    bobDb.collection("rooms").doc("film-night").update({
      ownerId: BOB_UID,
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    bobDb.collection("rooms").doc("film-night").update({
      playing: false,
      updatedAt: new Date(Date.now() + 60000),
    })
  );

  // Bob leaves the room
  await assertSucceeds(
    bobDb.collection("rooms").doc("film-night").update({
      memberUids: [ALICE_UID],
      memberNames: ["Alice"],
      memberCount: 1,
      updatedAt: new Date(Date.now() - 100),
    })
  );
});

test("Room messages: members can post and query; non-members denied", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const charlieDb = testEnv.authenticatedContext(CHARLIE_UID).firestore();

  await assertSucceeds(
    aliceDb.collection("rooms").doc("film-night").set(buildRoomPayload(ALICE_UID))
  );
  await assertSucceeds(
    bobDb.collection("rooms").doc("film-night").update({
      memberUids: [ALICE_UID, BOB_UID],
      memberNames: ["Alice", "Bob"],
      memberCount: 2,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Alice sends chat message
  await assertSucceeds(
    aliceDb.collection("rooms").doc("film-night").collection("messages").doc("msg_1").set({
      roomId: "film-night",
      userId: ALICE_UID,
      nick: "Alice",
      text: "Ready to watch!",
      kind: "CHAT",
      memberUids: [ALICE_UID, BOB_UID],
      createdAt: new Date(Date.now() - 300),
    })
  );

  // Bob reads messages via memberUids filter
  await assertSucceeds(
    bobDb
      .collection("rooms")
      .doc("film-night")
      .collection("messages")
      .where("memberUids", "array-contains", BOB_UID)
      .get()
  );

  // Non-member Charlie cannot post or list messages
  await assertFails(
    charlieDb.collection("rooms").doc("film-night").collection("messages").doc("msg_2").set({
      roomId: "film-night",
      userId: CHARLIE_UID,
      nick: "Charlie",
      text: "Sneaky",
      kind: "CHAT",
      memberUids: [CHARLIE_UID],
      createdAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    charlieDb.collection("rooms").doc("film-night").collection("messages").get()
  );
});
