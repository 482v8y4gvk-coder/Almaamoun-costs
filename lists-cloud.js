/* قسم قوائم الأسعار: نفس دخول ونفس قاعدة بيانات برنامج التكاليف.
   المدير بيفتح القسمين، والموظف بيفتح القوائم بس. ما في شي بدك تعدّله هون */
(() => {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const say = m => dispatchEvent(new CustomEvent('pl-error', { detail: m }));
  const cfg = { apiKey: "AIzaSyBLu7DcnV_j8qL8cVjoh3mPiMnZwk_Bx6o", authDomain: "almaamoun-costs.firebaseapp.com", projectId: "almaamoun-costs", storageBucket: "almaamoun-costs.firebasestorage.app", messagingSenderId: "240349081870", appId: "1:240349081870:web:840e2860efe173694de75f" };
  const ROOT = ['pl', 'main'];

  const card = (view, html) => { view.innerHTML = `<div class="card" style="max-width:440px;width:100%;margin:24px auto">${html}</div>`; };

  const ERR = {
    'auth/invalid-credential': 'الإيميل أو كلمة المرور غلط.', 'auth/wrong-password': 'كلمة المرور غلط.', 'auth/user-not-found': 'ما في حساب بهالإيميل.',
    'auth/invalid-email': 'الإيميل مش مكتوب صح.', 'auth/email-already-in-use': 'الحساب موجود، اضغط دخول.', 'auth/weak-password': 'كلمة المرور لازم 6 أحرف أو أكتر.',
    'auth/network-request-failed': 'ما في اتصال بالإنترنت.', 'auth/too-many-requests': 'محاولات كتيرة، انتظر شوي وجرّب.',
    'auth/operation-not-allowed': 'فعّل Email/Password من Firebase، قسم Authentication.', 'auth/configuration-not-found': 'فعّل Authentication بمشروع Firebase أول.',
    'auth/admin-restricted-operation': 'إنشاء الحسابات مقفول بمشروع Firebase.', 'auth/missing-password': 'اكتب كلمة المرور.'
  };

  const login = (view, A, auth) => new Promise(done => {
    card(view, `<h2>تسجيل الدخول</h2><form id="lf" style="display:grid;gap:12px"><label class="f">الإيميل<input id="lm" type="email" name="email" autocomplete="username" dir="ltr" required></label>
      <label class="f">كلمة المرور<input id="lp" type="password" name="password" autocomplete="current-password" dir="ltr" required minlength="6"></label><p class="bad" id="lerr" role="alert"></p>
      <button class="pri">دخول</button><button type="button" class="lnk" id="lfor">نسيت كلمة المرور</button></form>`);
    const q = s => view.querySelector(s), err = m => { q('#lerr').textContent = m; };
    const go = async f => {
      err('');
      try { await f(A, auth, q('#lm').value.trim(), q('#lp').value); } catch (e) { err(ERR[e.code] || 'تعذّر الدخول: ' + (e.code || e.message)); }
    };
    q('#lf').onsubmit = e => { e.preventDefault(); go((a, au, m, p) => a.signInWithEmailAndPassword(au, m, p).then(r => done(r.user))); };
    q('#lfor').onclick = () => { if (!q('#lm').value) return err('اكتب إيميلك أول.'); go((a, au, m) => a.sendPasswordResetEmail(au, m).then(() => err('بعتنالك رابط تغيير كلمة المرور على الإيميل.'))); };
  });

  /* خرائط فاضية بالدمج بتمسح الموجود بـ Firestore، فبنشيلها من التعديلات */
  const prune = o => {
    const r = {};
    for (const k in o) {
      const v = o[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) { const p = prune(v); if (Object.keys(p).length) r[k] = p; } else if (v !== undefined) r[k] = v;
    }
    return r;
  };

  window.plBackend = async view => {
    let B, A, F;
    try { [B, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(SDK + 'firebase-' + m + '.js'))); }
    catch { card(view, '<h2>ما في اتصال</h2><p>أول فتحة للبرنامج على الجهاز بدها إنترنت. بعدها بيفتح بدونه.</p><button class="pri" onclick="location.reload()">جرّب من جديد</button>'); return new Promise(() => {}); }

    const app = B.initializeApp(cfg), auth = A.getAuth(app);
    let fs;
    try { fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch { fs = F.getFirestore(app); }
    window.plSignOut = async () => { await A.signOut(auth); location.reload(); };

    await auth.authStateReady();
    const user = auth.currentUser || await login(view, A, auth);
    card(view, '<p>جاري تحميل القوائم…</p>');

    /* مين هاد: المدير ولا موظف؟ وقواعد Firestore بتتأكد كمان من جهتها */
    const mail = (user.email || '').toLowerCase(), RK = 'pl_role_' + user.uid;
    const stop = (h, p) => { card(view, `<h2>${h}</h2><p>${p}</p><div class="row"><button class="pri" id="again">جرّب من جديد</button><button class="btn" style="background:var(--bg)" id="out">خروج</button></div>`); view.querySelector('#again').onclick = () => location.reload(); view.querySelector('#out').onclick = window.plSignOut; return new Promise(() => {}); };
    let role = '';
    try {
      const g = await F.getDoc(F.doc(fs, 'pl', 'access'));
      if (g.exists() && g.data().owner === user.uid) role = 'owner';
      else { const s = await F.getDoc(F.doc(fs, 'staff', mail)); if (s.exists() && s.data().on === true) role = 'staff'; else if (!g.exists()) return stop('القوائم لسا مش مفعّلة', 'ادخل بحساب المدير على برنامج التكاليف، افتح «قوائم الأسعار» واضغط تفعيل.'); }
      try { role ? localStorage.setItem(RK, role) : localStorage.removeItem(RK); } catch {}
      if (!role) return stop('هالحساب ما إله صلاحية', esc(user.email) + ' مش مضاف على القوائم. اطلب من المدير يضيفك.');
    } catch (e) {
      try { role = localStorage.getItem(RK) || ''; } catch {}
      if (e.code === 'permission-denied') return stop('قاعدة البيانات مقفولة', 'انشر قواعد Firestore الجديدة من ملف firestore.rules بمشروع almaamoun-costs.');
      if (!role) return stop('ما في اتصال', 'أول فتحة على الجهاز بدها إنترنت.');
    }
    window.plRole = role;
    window.plAccount = () => `<p>داخل بحساب <span dir="ltr">${esc(user.email)}</span></p><button class="bad" data-a="signout">تسجيل خروج من هالجهاز</button>`;

    /* الكتابة بتنحفظ على الجهاز فوراً وبتنرفع لوحدها لما يرجع النت */
    const write = p => { p.catch(e => { console.error(e); say(e.code === 'permission-denied' ? 'ما انحفظ: ما إلك صلاحية على هالتعديل' : 'ما انحفظ التغيير: ' + (e.code || e.message)); }); return Promise.resolve(); };
    return {
      doc: path => {
        const ref = F.doc(fs, ...ROOT, ...path.split('/'));
        return {
          get: async () => ({ exists: (await F.getDoc(ref)).exists() }),
          set: d => write(F.setDoc(ref, d, { merge: true })),
          update: d => { const p = prune(d); return Object.keys(p).length ? write(F.setDoc(ref, p, { merge: true })) : Promise.resolve(); },
          delete: () => write(F.deleteDoc(ref))
        };
      },
      collection: name => ({
        onSnapshot: (next, error) => {
          let first = true, timer, last;
          const send = () => { clearTimeout(timer); first = false; next({ docs: last.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })), metadata: { fromCache: false } }); };
          return F.onSnapshot(F.collection(fs, ...ROOT, name), { includeMetadataChanges: true }, s => {
            last = s;
            /* فاضي من ذاكرة الجهاز: استنى السيرفر شوي قبل ما نعتبره فاضي */
            if (first && s.empty && s.metadata.fromCache) { clearTimeout(timer); timer = setTimeout(send, navigator.onLine ? 6000 : 600); return; }
            if (first || s.docChanges().length) send();
          }, error);
        }
      })
    };
  };
})();
