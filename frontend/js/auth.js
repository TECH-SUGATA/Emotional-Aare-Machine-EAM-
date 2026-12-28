/* Firebase Authentication. The SDK is only downloaded when config.js is filled in. */
import { firebaseConfig } from './config.js';
import { account, enterAccount, leaveAccount } from './store.js';

export const configured = ['apiKey', 'authDomain', 'projectId', 'appId'].every(k => firebaseConfig[k]);

const SDK = 'https://www.gstatic.com/firebasejs/12.19.0/';
let loading = null, fb = null, auth = null;
let leaving = false; // we are signing out ourselves, so the listener below must not reload first

export function load() {
  loading ||= Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')])
    .then(([core, lib]) => {
      fb = lib;
      auth = lib.getAuth(core.initializeApp(firebaseConfig));
      return auth;
    })
    .catch(err => { loading = null; throw Object.assign(err, { code: 'auth/network-request-failed' }); });
  return loading;
}

/* "Keep me signed in": stays after the browser closes. Otherwise this tab only. */
export async function setRemember(remember) {
  await load();
  await fb.setPersistence(auth, remember ? fb.browserLocalPersistence : fb.browserSessionPersistence);
}

/* Switch the app to this person's data. A reload drops anything held in memory. */
function enter(user, remember, name = user.displayName) {
  if (enterAccount({ id: user.uid, email: user.email || '' }, remember, (name || '').trim().slice(0, 30))) location.reload();
}

export async function signIn(email, password, remember) {
  await setRemember(remember);
  const { user } = await fb.signInWithEmailAndPassword(auth, email, password);
  enter(user, remember);
}

export async function signUp(name, email, password, remember) {
  await setRemember(remember);
  const { user } = await fb.createUserWithEmailAndPassword(auth, email, password);
  if (name) await fb.updateProfile(user, { displayName: name }).catch(() => {});
  enter(user, remember, name);
}

/* The popup must open straight from the tap, so the login screen loads the SDK and sets persistence early. */
export async function google(remember) {
  if (!auth) await setRemember(remember);
  const { user } = await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
  enter(user, remember);
}

export async function resetPassword(email) {
  await load();
  await fb.sendPasswordResetEmail(auth, email);
}

export async function signOut() {
  await load();
  leaving = true;
  await fb.signOut(auth).catch(err => { leaving = false; throw err; });
  leaveAccount();
  location.reload();
}

/* A fresh proof of who is signed in, for our own server. */
export async function getToken() {
  if (!configured) return null;
  await load();
  await auth.authStateReady();
  return auth.currentUser ? auth.currentUser.getIdToken() : null;
}

/* Firebase only deletes an account soon after sign-in, so check before anything else is removed. */
export async function deleteAccount(removeData, beforeReload) {
  await load();
  await auth.authStateReady();
  const signedInAt = Date.parse(auth.currentUser?.metadata.lastSignInTime);
  if (!(Date.now() - signedInAt < 4 * 60 * 1000)) throw Object.assign(new Error('Signed in too long ago'), { code: 'auth/requires-recent-login' });
  await removeData();
  leaving = true;
  await fb.deleteUser(auth.currentUser).catch(err => { leaving = false; throw err; });
  beforeReload();
  location.reload();
}

const MESSAGES = {
  'auth/invalid-credential': 'Email or password is wrong.',
  'auth/wrong-password': 'Email or password is wrong.',
  'auth/user-not-found': 'Email or password is wrong.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists. Log in instead.',
  'auth/weak-password': 'Use a longer password (at least 6 characters).',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection to the login service. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/unauthorized-domain': 'This web address is not allowed yet. Add it in Firebase under Authentication → Settings → Authorised domains.',
  'auth/operation-not-allowed': 'This sign-in method is turned off in Firebase.',
  'auth/account-exists-with-different-credential': 'This email already uses another sign-in method.',
  'auth/requires-recent-login': 'For safety, log out, log in again, then delete the account.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/internal-error': 'Google sign-in could not start. Check your internet and try again, or use email.',
};
/** A friendly sentence for an error, or '' when the person simply closed the Google window. */
export const errorText = err => (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(err?.code)
  ? ''
  : MESSAGES[err?.code] || 'Something went wrong. Please try again.');

/* On start, make sure Firebase agrees about who is signed in, and follow sign-outs from other tabs. */
if (configured) {
  load().then(async () => {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (account() && account().id !== user?.uid) { leaveAccount(); location.reload(); return; }
    if (!account() && user) { enter(user, true); return; }
    fb.onAuthStateChanged(auth, now => { if (!now && account() && !leaving) { leaveAccount(); location.reload(); } });
  }).catch(() => { /* offline: keep using the data already on this device */ });
}
