// บัญชีผู้เล่น: ล็อกอิน Google ผ่าน Firebase และเก็บตัวละครไว้กับบัญชี
// โหลดตัว Firebase เฉพาะตอนใช้ หน้าเกมและโหมดออฟไลน์จึงไม่หนักขึ้น
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';
const load = (url) => new Function('u', 'return import(u)')(url); // ให้ esbuild ปล่อย import ไว้เหมือนเดิม

let ready = null;
function firebase(config) {
  if (window.lwAuthFake) return Promise.resolve(window.lwAuthFake); // ใช้ในสคริปต์ทดสอบ
  ready ||= Promise.all([load(`${SDK}/firebase-app.js`), load(`${SDK}/firebase-auth.js`)]).then(([app, a]) => {
    const auth = a.getAuth(app.initializeApp(config));
    const who = (u) => (u ? { uid: u.uid, name: u.displayName || '', token: () => u.getIdToken() } : null);
    return {
      user: () => auth.authStateReady().then(() => who(auth.currentUser)),
      signIn: () => a.signInWithPopup(auth, new a.GoogleAuthProvider()).then((r) => who(r.user)),
      signOut: () => a.signOut(auth),
    };
  }).catch((e) => { ready = null; throw e; });
  return ready;
}
// ข้อมูลของบัญชี อ่านเขียนได้เฉพาะเจ้าของ (ดู Rules ใน Firebase)
async function cloud(db, user, data) {
  const url = `${db.replace(/\/+$/, '')}/lwu/${encodeURIComponent(user.uid)}.json?auth=${await user.token()}`;
  const r = await fetch(url, data ? { method: 'PUT', body: JSON.stringify(data) } : {});
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
module.exports = { firebase, cloud };
