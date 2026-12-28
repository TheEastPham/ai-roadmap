/* Nối với Firebase: đăng nhập Google và đọc, ghi một tài liệu cho mỗi người ở roadmaps/{uid}.
   Chỉ tải thư viện khi cần, nên không có cấu hình hoặc không đăng nhập thì trang không gọi ra ngoài. */
(function () {
  "use strict";
  const SDK = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
  let ready = null;

  function connect() {
    if (!ready) {
      ready = Promise.all(["app", "auth", "firestore-lite"].map((name) => import(SDK + name + ".js"))).then(([app, auth, store]) => {
        const instance = app.initializeApp(window.CLOUD_CONFIG);
        return { auth, store, session: auth.getAuth(instance), db: store.getFirestore(instance) };
      });
      ready.catch(() => { ready = null; });   // mất mạng thì lần sau tải lại
    }
    return ready;
  }

  window.Cloud = {
    enabled: !!window.CLOUD_CONFIG,
    connect,
    // Gọi lại mỗi khi đăng nhập hoặc đăng xuất; user là null hoặc { uid, name }.
    async watch(onUser) {
      const f = await connect();
      f.auth.onAuthStateChanged(f.session, (u) => onUser(u ? { uid: u.uid, name: u.email || u.displayName || "" } : null));
    },
    async signIn() {
      const f = await connect();
      const google = new f.auth.GoogleAuthProvider();
      google.setCustomParameters({ prompt: "select_account" });
      await f.auth.signInWithPopup(f.session, google);
    },
    async signOut() { const f = await connect(); await f.auth.signOut(f.session); },
    async load(uid) {
      const f = await connect();
      const snap = await f.store.getDoc(f.store.doc(f.db, "roadmaps", uid));
      return snap.exists() ? { rev: snap.data().rev, text: snap.data().data } : null;
    },
    async save(uid, rev, text) {
      const f = await connect();
      const ref = f.store.doc(f.db, "roadmaps", uid);
      return f.store.runTransaction(f.db, async (tx) => {
        const snap = await tx.get(ref);
        if ((snap.exists() ? snap.data().rev : 0) !== rev) throw Object.assign(new Error("stale"), { code: "stale" });
        tx.set(ref, { rev: rev + 1, data: text, savedAt: f.store.serverTimestamp() });
        return rev + 1;
      });
    }
  };
})();
